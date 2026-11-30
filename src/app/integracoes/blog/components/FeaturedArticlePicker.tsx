"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { LuCheck, LuImage, LuSave, LuSearch, LuX } from "react-icons/lu";
import { getApiErrorMessage } from "@/lib/api";
import { blogApi } from "../api";
import type { Article, Category } from "../types";
import EditorialImage from "./EditorialImage";
import styles from "./FeaturedArticlePicker.module.css";

const PAGE_SIZE = 12;
const DRAG_SCROLL_EDGE_PX = 72;
const DRAG_SCROLL_MAX_STEP_PX = 14;

type Props = {
  open: boolean;
  selectedArticles: Article[];
  categories: Category[];
  onClose: () => void;
  onSelectionSaved: (articles: Article[]) => void;
};

/** Search and persist homepage feature selection through the existing authenticated API. */
export default function FeaturedArticlePicker({ open, selectedArticles, categories, onClose, onSelectionSaved }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const nextPageControllerRef = useRef<AbortController | null>(null);
  const dragScrollFrameRef = useRef<number | null>(null);
  const dragScrollStepRef = useRef(0);
  const [query, setQuery] = useState("");
  const [articles, setArticles] = useState<Article[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [initialSelection, setInitialSelection] = useState(selectedArticles);
  const [draftSelection, setDraftSelection] = useState(selectedArticles);
  const [savingSelection, setSavingSelection] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [draggedArticleId, setDraggedArticleId] = useState<string | null>(null);
  const wasOpenRef = useRef(false);
  const hasUnsavedChanges = initialSelection.length !== draftSelection.length
    || initialSelection.some((article, index) => article.id !== draftSelection[index]?.id);

  const stopSelectedRailScroll = useCallback(() => {
    if (dragScrollFrameRef.current !== null) {
      cancelAnimationFrame(dragScrollFrameRef.current);
      dragScrollFrameRef.current = null;
    }
    dragScrollStepRef.current = 0;
  }, []);

  useEffect(() => {
    if (open) return stopSelectedRailScroll;
  }, [open, stopSelectedRailScroll]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const currentSelection = [...selectedArticles];
      setInitialSelection(currentSelection);
      setDraftSelection(currentSelection);
      setSaveMessage("");
      setLoadError("");
    }
    wasOpenRef.current = open;
  }, [open, selectedArticles]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    nextPageControllerRef.current?.abort();
    const timer = window.setTimeout(() => {
      setArticles([]);
      setPage(1);
      setLoading(true);
      setLoadError("");
      blogApi.list({
        ...(query.trim() ? { q: query.trim() } : {}),
        page: 1,
        pageSize: PAGE_SIZE,
        sort: "updatedAt",
      }, controller.signal)
        .then((catalog) => {
          if (controller.signal.aborted) return;
          setArticles(catalog.items);
          setPage(catalog.page);
          setPages(catalog.pages);
          setTotal(catalog.total);
        })
        .catch((reason) => {
          if (!controller.signal.aborted) setLoadError(getApiErrorMessage(reason, "Não foi possível buscar os artigos."));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, query.trim() ? 260 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
      nextPageControllerRef.current?.abort();
    };
  }, [open, query]);

  function toggleFeatured(article: Article) {
    const featured = !draftSelection.some((item) => item.id === article.id);
    setDraftSelection((current) => featured
      ? [...current, { ...article, featured: true }]
      : current.filter((item) => item.id !== article.id));
    setSaveMessage("");
    setLoadError("");
  }

  function moveSelectedArticle(articleId: string, targetIndex: number) {
    if (savingSelection) return;
    setDraftSelection((current) => {
      const from = current.findIndex((article) => article.id === articleId);
      if (from < 0 || from === targetIndex || targetIndex < 0 || targetIndex >= current.length) return current;
      const next = [...current];
      const [article] = next.splice(from, 1);
      next.splice(targetIndex, 0, article);
      return next;
    });
    setSaveMessage("");
    setLoadError("");
  }

  function handleSelectedRailDragOver(event: DragEvent<HTMLDivElement>) {
    if (!draggedArticleId || savingSelection) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const rail = event.currentTarget;
    const { left, right, width } = rail.getBoundingClientRect();
    const edge = Math.min(DRAG_SCROLL_EDGE_PX, width / 3);
    const leftPressure = Math.max(0, edge - (event.clientX - left));
    const rightPressure = Math.max(0, edge - (right - event.clientX));
    const pressure = edge > 0 ? (rightPressure - leftPressure) / edge : 0;
    dragScrollStepRef.current = Math.round(Math.max(-1, Math.min(1, pressure)) * DRAG_SCROLL_MAX_STEP_PX);
    if (!dragScrollStepRef.current) {
      stopSelectedRailScroll();
      return;
    }
    if (dragScrollFrameRef.current !== null) return;

    function scrollSelectedRail() {
      const previous = rail.scrollLeft;
      rail.scrollLeft += dragScrollStepRef.current;
      dragScrollFrameRef.current = rail.scrollLeft === previous ? null : requestAnimationFrame(scrollSelectedRail);
    }
    dragScrollFrameRef.current = requestAnimationFrame(scrollSelectedRail);
  }

  function finishSelectedArticleDrag() {
    stopSelectedRailScroll();
    setDraggedArticleId(null);
  }

  async function saveSelection() {
    const initialById = new Map(initialSelection.map((article) => [article.id, article]));
    const draftById = new Map(draftSelection.map((article) => [article.id, article]));
    const changes = [
      ...initialSelection
        .filter((article) => !draftById.has(article.id))
        .map((article) => ({ id: article.id, revision: article.revision, featured: false })),
      ...draftSelection
        .map((article, position) => ({ id: article.id, revision: article.revision, featured: true, position }))
        .filter(({ id, position }) => initialById.get(id)?.featuredPosition !== position),
    ];
    if (!changes.length || savingSelection) return;

    setSavingSelection(true);
    setLoadError("");
    setSaveMessage("");
    try {
      const updatedArticles = await blogApi.saveFeaturedSelection(changes);
      const updatedById = new Map(updatedArticles.map((article) => [article.id, article]));
      const savedSelection = draftSelection.map((article) => updatedById.get(article.id) ?? article);
      setArticles((current) => current.map((article) => updatedById.get(article.id) ?? article));
      setDraftSelection(savedSelection);
      setInitialSelection(savedSelection);
      onSelectionSaved(savedSelection);
      setSaveMessage(updatedArticles.some((article) => article.status === "published" || article.status === "demo")
        ? "Destaques salvos; artigos publicados sincronizados com o site."
        : "Seleção salva. Artigos não publicados só aparecem no site após a publicação.");
    } catch (reason) {
      setLoadError(getApiErrorMessage(reason, "Não foi possível salvar e sincronizar os destaques."));
    } finally {
      setSavingSelection(false);
    }
  }

  async function showMoreArticles() {
    if (loadingMore || loading || page >= pages) return;
    const controller = new AbortController();
    nextPageControllerRef.current?.abort();
    nextPageControllerRef.current = controller;
    setLoadingMore(true);
    setLoadError("");
    try {
      const nextCatalog = await blogApi.list({
        ...(query.trim() ? { q: query.trim() } : {}),
        page: page + 1,
        pageSize: PAGE_SIZE,
        sort: "updatedAt",
      }, controller.signal);
      if (controller.signal.aborted) return;
      setArticles((current) => [...current, ...nextCatalog.items]);
      setPage(nextCatalog.page);
      setPages(nextCatalog.pages);
      setTotal(nextCatalog.total);
    } catch (reason) {
      if (!controller.signal.aborted) setLoadError(getApiErrorMessage(reason, "Não foi possível carregar mais artigos."));
    } finally {
      if (!controller.signal.aborted) setLoadingMore(false);
    }
  }

  function showFewerArticles() {
    if (page <= 1 || loadingMore) return;
    const previousPage = page - 1;
    setArticles((current) => current.slice(0, previousPage * PAGE_SIZE));
    setPage(previousPage);
  }

  function categoryName(article: Article) {
    return categories.find((category) => category.slug === article.category)?.name || article.category;
  }

  return (
    <dialog
      ref={dialogRef}
      id="featured-article-picker-dialog"
      className={styles.dialog}
      aria-labelledby="featured-article-picker-title"
      onClose={onClose}
    >
      <div className={styles.panel}>
        <header className={styles.header}>
          <div>
            <span className={styles.eyebrow}>Página inicial</span>
            <h2 id="featured-article-picker-title">Selecionar artigos em destaque</h2>
            <p>Marque os artigos e salve para sincronizar o carrossel principal com o site.</p>
          </div>
          <button className={styles.closeButton} type="button" aria-label="Fechar seleção de artigos" onClick={() => dialogRef.current?.close()}>
            <LuX aria-hidden="true" />
          </button>
        </header>

        <div className={styles.selectedSection}>
          <h3>Artigos selecionados <span>{draftSelection.length}</span></h3>
          {draftSelection.length > 1 && (
            <p id="featured-selection-order-help" className={styles.selectionStatus}>
              Arraste os artigos para mudar a ordem. Pelo teclado, use Alt e as setas esquerda ou direita no card.
            </p>
          )}
          {draftSelection.length ? (
            <div
              className={styles.selectedRail}
              aria-label="Artigos selecionados para destaque"
              onDragOver={handleSelectedRailDragOver}
              onDragLeave={(event) => {
                const nextTarget = event.relatedTarget;
                if (nextTarget instanceof Node) {
                  if (!event.currentTarget.contains(nextTarget)) stopSelectedRailScroll();
                  return;
                }
                const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
                const pointerInside = event.clientX >= left && event.clientX < right
                  && event.clientY >= top && event.clientY < bottom;
                if (!pointerInside) stopSelectedRailScroll();
              }}
              onDrop={finishSelectedArticleDrag}
            >
              {draftSelection.map((article, index) => {
                const poster = article.spotlight?.poster || article.cover;
                return (
                  <article
                    key={article.id}
                    className={styles.selectedCard}
                    aria-label={`Posição ${index + 1} de ${draftSelection.length}: ${article.title}`}
                    aria-describedby={draftSelection.length > 1 ? "featured-selection-order-help" : undefined}
                    tabIndex={draftSelection.length > 1 ? 0 : undefined}
                    draggable={!savingSelection && draftSelection.length > 1}
                    data-dragging={draggedArticleId === article.id}
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", article.id);
                      setDraggedArticleId(article.id);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (draggedArticleId) moveSelectedArticle(draggedArticleId, index);
                    }}
                    onDragEnd={finishSelectedArticleDrag}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget || !event.altKey) return;
                      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                      event.preventDefault();
                      moveSelectedArticle(article.id, index + (event.key === "ArrowLeft" ? -1 : 1));
                    }}
                  >
                    <span className={styles.selectedImage}>
                      {poster ? <EditorialImage src={poster} alt="" className={styles.selectedCover} /> : <LuImage aria-hidden="true" />}
                    </span>
                    <span className={styles.selectedTitle} title={article.title}>{article.title}</span>
                    <button type="button" disabled={savingSelection} aria-label={`Remover ${article.title} dos destaques`} onClick={() => toggleFeatured(article)}>
                      <LuX aria-hidden="true" />
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className={styles.noSelection}>Nenhum artigo selecionado. Marque um cartão abaixo para incluí-lo.</p>
          )}
        </div>

        <div className={styles.searchField}>
          <LuSearch aria-hidden="true" />
          <input
            id="featured-article-search"
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar artigos"
            aria-label="Buscar artigos"
            autoComplete="off"
          />
          {query && (
            <button
              id="featured-article-search-clear"
              type="button"
              aria-label="Limpar busca"
              onClick={() => {
                setQuery("");
                searchInputRef.current?.focus();
              }}
            >
              <LuX aria-hidden="true" />
            </button>
          )}
        </div>

        {loadError && <p className={styles.error} role="alert">{loadError}</p>}
        {loading ? (
          <p className={styles.status} role="status">Buscando artigos…</p>
        ) : articles.length ? (
          <div className={styles.articleGrid} data-ui="featured-article-picker-grid">
            {articles.map((article) => {
              const busy = savingSelection;
              const selected = draftSelection.some((item) => item.id === article.id);
              const poster = article.spotlight?.poster || article.cover;
              const posterAlt = article.spotlight?.posterAlt || article.coverAlt;
              return (
                <label key={article.id} className={styles.articleCard} data-selected={selected} aria-busy={busy}>
                  <input
                    id={`featured-picker-checkbox-${article.id}`}
                    type="checkbox"
                    checked={selected}
                    disabled={busy}
                    onChange={() => void toggleFeatured(article)}
                    aria-label={`${selected ? "Remover" : "Selecionar"} ${article.title} ${selected ? "dos" : "para os"} destaques`}
                  />
                  <span className={styles.articleImage}>
                    {poster ? <EditorialImage src={poster} alt={posterAlt} className={styles.articleCover} /> : <LuImage aria-hidden="true" />}
                  </span>
                  <span className={styles.articleInfo}>
                    <span className={styles.articleCategory}>{categoryName(article)}</span>
                    <strong title={article.title}>{article.title}</strong>
                    <span className={styles.articleStatus}>{article.status === "published" ? "Publicado" : article.status === "demo" ? "Demonstrativo" : article.status === "archived" ? "Arquivado" : "Rascunho"}</span>
                  </span>
                  <span className={styles.checkmark} aria-hidden="true"><LuCheck /></span>
                </label>
              );
            })}
          </div>
        ) : (
          <p className={styles.status}>Nenhum artigo encontrado para essa busca.</p>
        )}

        <footer className={styles.footer}>
          <div className={styles.footerStatus}>
            <span aria-live="polite">Mostrando {articles.length} de {total} artigos</span>
            <span className={styles.selectionStatus} aria-live="polite">
              {saveMessage || (hasUnsavedChanges ? "Alterações pendentes" : "Seleção salva")}
            </span>
          </div>
          <div className={styles.footerActions}>
            <button type="button" disabled={loading || loadingMore || page <= 1} onClick={showFewerArticles}>Ver menos</button>
            <button type="button" disabled={loading || loadingMore || page >= pages} onClick={() => void showMoreArticles()}>
              {loadingMore ? "Carregando…" : "Ver mais"}
            </button>
            <button
              id="featured-selection-save-button"
              className={styles.saveButton}
              type="button"
              disabled={savingSelection || loading || !hasUnsavedChanges}
              onClick={() => void saveSelection()}
            >
              <LuSave aria-hidden="true" /> {savingSelection ? "Salvando e sincronizando..." : "Salvar e sincronizar com o site"}
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
