"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LuArrowLeft, LuArrowRight, LuCircleAlert, LuFileText, LuImage, LuMonitor, LuPencil, LuSmartphone } from "react-icons/lu";
import { getApiErrorMessage } from "@/lib/api";
import { blogApi } from "../api";
import type { Article, Category } from "../types";
import { formatArticleDate } from "../catalogUtils";
import EditorialImage from "./EditorialImage";
import FeaturedArticlePicker from "./FeaturedArticlePicker";
import styles from "./FeaturedArticlesSection.module.css";

type FeaturedArticlesState = {
  articles: Article[];
  error: string;
  loading: boolean;
};

/** Loads the complete editorial selection independently from catalog filters and pagination. */
export default function FeaturedArticlesSection({ categories }: { categories: Category[] }) {
  const [state, setState] = useState<FeaturedArticlesState>({ articles: [], error: "", loading: true });
  const [activeIndex, setActiveIndex] = useState(0);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [pickerOpen, setPickerOpen] = useState(false);
  const activeArticle = state.articles[activeIndex] ?? state.articles[0];

  useEffect(() => {
    const controller = new AbortController();
    async function loadFeaturedArticles() {
      const filters = { featured: "true", pageSize: 48, sort: "publishedAt" };
      const firstPage = await blogApi.list({ ...filters, page: 1 }, controller.signal);
      const articles = [...firstPage.items];
      for (let page = 2; page <= firstPage.pages; page += 1) {
        const catalog = await blogApi.list({ ...filters, page }, controller.signal);
        articles.push(...catalog.items);
      }
      return articles.sort((a, b) =>
        (a.featuredPosition ?? Number.MAX_SAFE_INTEGER) - (b.featuredPosition ?? Number.MAX_SAFE_INTEGER));
    }
    loadFeaturedArticles()
      .then((articles) => {
        if (!controller.signal.aborted) {
          setState({ articles, error: "", loading: false });
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted) {
          setState({ articles: [], error: getApiErrorMessage(reason, "Não foi possível carregar os artigos em destaque."), loading: false });
        }
      });
    return () => controller.abort();
  }, []);

  return (
    <section
      id="blog-featured-articles"
      className={styles.section}
      aria-labelledby="blog-featured-articles-title"
      data-section="blog-featured-articles"
      aria-busy={state.loading}
    >
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>Seleção editorial</span>
          <h2 id="blog-featured-articles-title">Artigos em destaque</h2>
        </div>
        {!state.loading && !state.error && <span className={styles.count}>{state.articles.length} artigos</span>}
      </header>

      {state.loading ? (
        <p className={styles.message} role="status"><LuFileText aria-hidden="true" />Carregando destaques…</p>
      ) : state.error ? (
        <p className={styles.message} role="alert"><LuCircleAlert aria-hidden="true" />{state.error}</p>
      ) : state.articles.length && activeArticle ? (
        <div className={styles.content} data-ui="featured-articles-workspace">
          <div className={styles.selection}>
            <h3 id="blog-featured-article-selection-title">Artigos selecionados</h3>
            <button
              id="featured-article-picker-open"
              className={styles.openPicker}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={pickerOpen}
              aria-controls="featured-article-picker-dialog"
              onClick={() => setPickerOpen(true)}
            >
              <LuPencil aria-hidden="true" /> Selecionar artigos
            </button>
            <div className={styles.selectionList} role="group" aria-labelledby="blog-featured-article-selection-title">
              {state.articles.map((article, index) => {
                const category = categories.find((item) => item.slug === article.category)?.name || article.category;
                return (
                  <div key={article.id} id={`blog-featured-article-${article.id}`} className={styles.choice} data-selected={index === activeIndex}>
                    <button
                      className={styles.choiceButton}
                      type="button"
                      aria-pressed={index === activeIndex}
                      aria-label={`Mostrar no carrossel: ${article.title}`}
                      onClick={() => setActiveIndex(index)}
                    >
                      <span className={styles.choiceImage}>
                        {article.cover ? <EditorialImage src={article.cover} alt="" className={styles.choiceCover} /> : <LuImage aria-hidden="true" />}
                      </span>
                      <span className={styles.choiceCopy}>
                        <span className={styles.category}>{category}</span>
                        <span className={styles.choiceTitle}>{article.title}</span>
                      </span>
                    </button>
                    <Link className={styles.editLink} href={`/integracoes/blog/${article.id}`} aria-label={`Editar artigo em destaque: ${article.title}`}>
                      Editar
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={styles.previewColumn}>
            <div className={styles.previewToolbar}>
              <span className={styles.previewMode} aria-live="polite">
                Prévia: {previewDevice === "desktop" ? "PC" : "Mobile"}
              </span>
              <button
                id="featured-carousel-device-toggle"
                className={styles.previewDeviceToggle}
                type="button"
                aria-label={`Alternar prévia para ${previewDevice === "desktop" ? "mobile" : "PC"}`}
                onClick={() => setPreviewDevice((current) => current === "desktop" ? "mobile" : "desktop")}
              >
                {previewDevice === "desktop" ? <LuSmartphone aria-hidden="true" /> : <LuMonitor aria-hidden="true" />}
                {previewDevice === "desktop" ? "Visualizar no mobile" : "Visualizar no PC"}
              </button>
            </div>
            <CarouselPreview
              article={activeArticle}
              category={categories.find((item) => item.slug === activeArticle.category)?.name || activeArticle.category}
              index={activeIndex}
              articles={state.articles}
              device={previewDevice}
              onSelect={setActiveIndex}
            />
          </div>
        </div>
      ) : (
        <>
          <p className={styles.message}>Nenhum artigo foi marcado como destaque.</p>
          <button
            id="featured-article-picker-open-empty"
            className={styles.openPicker}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={pickerOpen}
            aria-controls="featured-article-picker-dialog"
            onClick={() => setPickerOpen(true)}
          >
            <LuPencil aria-hidden="true" /> Selecionar artigos
          </button>
        </>
      )}
      <FeaturedArticlePicker
        open={pickerOpen}
        selectedArticles={state.articles}
        categories={categories}
        onClose={() => setPickerOpen(false)}
        onSelectionSaved={(articles) => {
          setState((current) => ({ ...current, articles }));
          setActiveIndex(0);
        }}
      />
    </section>
  );
}

function CarouselPreview({
  article,
  category,
  index,
  articles,
  device,
  onSelect,
}: {
  article: Article;
  category: string;
  index: number;
  articles: Article[];
  device: "desktop" | "mobile";
  onSelect: (index: number) => void;
}) {
  const changeSlide = (direction: -1 | 1) => {
    onSelect((index + direction + articles.length) % articles.length);
  };
  const poster = article.spotlight?.poster || article.cover;
  const title = article.spotlight?.title?.trim() || article.title;

  return (
    <section className={styles.preview} aria-label="Simulação do carrossel da página inicial" data-component="featured-home-carousel-preview" data-device={device}>
      {article.cover && <EditorialImage src={article.cover} alt="" className={styles.previewBackdrop} />}
      <div className={styles.previewScrim} aria-hidden="true" />
      <div className={styles.previewFeature} data-ui="featured-home-carousel-slide" aria-live="polite">
        <div className={styles.previewPoster}>
          {poster ? <EditorialImage src={poster} alt={article.spotlight?.posterAlt || article.coverAlt || `Capa de ${title}`} className={styles.previewPosterImage} /> : <LuImage aria-hidden="true" />}
        </div>
        <div className={styles.previewCopy}>
          <span className={styles.previewEyebrow}>Destaque da página inicial</span>
          <h3>{title}</h3>
          <div className={styles.previewMeta}>
            <span>{category}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time>
          </div>
          <p>{article.summary || "Sem resumo definido."}</p>
          <Link href={`/integracoes/blog/${article.id}?preview=1`} className={styles.previewAction}>
            Prévia do artigo <LuArrowRight aria-hidden="true" />
          </Link>
        </div>
      </div>
      <div className={styles.previewNavigation}>
        <div className={styles.previewRailHeading}>
          <span>ESCOLHA SUA PRÓXIMA HISTÓRIA</span>
          <span className={styles.previewCounter}>{String(index + 1).padStart(2, "0")} / {String(articles.length).padStart(2, "0")}</span>
        </div>
        <div className={styles.previewControls}>
          <button id="featured-carousel-previous" type="button" onClick={() => changeSlide(-1)} aria-label="Destaque anterior">
            <LuArrowLeft aria-hidden="true" />
          </button>
          <div className={styles.previewPagination} role="group" aria-label="Escolher artigo em destaque">
            {articles.map((item, itemIndex) => (
              <button
                key={item.id}
                id={`featured-carousel-slide-${item.id}`}
                type="button"
                aria-label={`Mostrar artigo ${itemIndex + 1}: ${item.title}`}
                aria-current={itemIndex === index ? "true" : undefined}
                onClick={() => onSelect(itemIndex)}
              >
                <span aria-hidden="true">{itemIndex + 1}</span>
              </button>
            ))}
          </div>
          <button id="featured-carousel-next" type="button" onClick={() => changeSlide(1)} aria-label="Próximo destaque">
            <LuArrowRight aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
