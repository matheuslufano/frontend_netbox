"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LuArrowDown,
  LuArrowLeft,
  LuArrowUp,
  LuCheck,
  LuExternalLink,
  LuFileImage,
  LuImage,
  LuLoaderCircle,
  LuMonitorPlay,
  LuPlus,
  LuRefreshCw,
  LuSave,
  LuTrash2,
  LuType,
  LuUpload,
  LuVideo,
  LuWrench,
} from "react-icons/lu";
import { useRouter } from "next/navigation";
import { getApiErrorMessage } from "@/lib/api";
import { siteContentApi } from "./siteContentApi";
import {
  emptyInstitutionalDraft,
  institutionalPages,
  type InstitutionalHeroSlide,
  type InstitutionalPage,
  type InstitutionalSection,
  type InstitutionalSiteDraft,
} from "./siteContent";
import styles from "./SiteInstitutionalEditor.module.css";

type SectionType = InstitutionalSection["type"];
const institutionalSiteUrl = (
  process.env.NEXT_PUBLIC_INSTITUTIONAL_SITE_URL ||
  process.env.NEXT_PUBLIC_BLOG_SITE_URL ||
  "https://netbox.net.br"
).replace(/\/$/, "");

export default function SiteInstitutionalEditor() {
  const router = useRouter();
  const [draft, setDraft] = useState<InstitutionalSiteDraft | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>("home");
  const [revision, setRevision] = useState(0);
  const [publishedRevision, setPublishedRevision] = useState<number | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadDraft = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const result = await siteContentApi.read(signal);
      if (signal?.aborted) return;
      setDraft(result.content ? normalizeDraft(result.content) : structuredClone(emptyInstitutionalDraft));
      setRevision(result.revision);
      setPublishedRevision(result.publishedRevision);
      setCanManage(result.canManage);
      setDirty(false);
    } catch (reason) {
      if (!signal?.aborted) setError(getApiErrorMessage(reason, "Não foi possível carregar o conteúdo institucional."));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const loadTimer = window.setTimeout(() => { void loadDraft(controller.signal); }, 0);
    return () => { window.clearTimeout(loadTimer); controller.abort(); };
  }, [loadDraft]);

  const selectedPage = useMemo(
    () => draft?.pages.find((page) => page.slug === selectedSlug),
    [draft, selectedSlug],
  );

  function updateDraft(update: (current: InstitutionalSiteDraft) => InstitutionalSiteDraft) {
    setDraft((current) => (current ? update(current) : current));
    setDirty(true);
    setNotice("");
  }

  function updatePage(update: (page: InstitutionalPage) => InstitutionalPage) {
    updateDraft((current) => ({
      ...current,
      pages: current.pages.map((page) => page.slug === selectedSlug ? update(page) : page),
    }));
  }

  function updateSlide(slideId: string, changes: Partial<InstitutionalHeroSlide>) {
    updateDraft((current) => ({
      ...current,
      heroSlides: current.heroSlides.map((slide) => slide.id === slideId ? { ...slide, ...changes } : slide),
    }));
  }

  function moveSlide(index: number, direction: -1 | 1) {
    if (!draft) return;
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= draft.heroSlides.length) return;
    updateDraft((current) => ({ ...current, heroSlides: moveItem(current.heroSlides, index, nextIndex) }));
  }

  function addSlide() {
    updateDraft((current) => ({
      ...current,
      heroSlides: [...current.heroSlides, {
        id: createContentId("novo-slide"),
        title: "Novo destaque",
        text: "",
        image: "/carousel/netbox-familia.jpg",
        mobileImage: "/carousel/mobile-v2-casa.jpg",
        imageAlt: "",
        position: "center",
        side: "left",
        videoUrl: "",
      }],
    }));
  }

  function addSection(type: SectionType) {
    if (!selectedPage) return;
    updatePage((page) => ({
      ...page,
      sections: [...page.sections, {
        id: createContentId("secao"),
        type,
        title: type === "text" ? "Nova seção" : type === "image" ? "Imagem em destaque" : "Vídeo em destaque",
        body: "",
        image: "",
        imageAlt: "",
        videoUrl: "",
        enabled: true,
      }],
    }));
  }

  function updateSection(sectionId: string, changes: Partial<InstitutionalSection>) {
    updatePage((page) => ({
      ...page,
      sections: page.sections.map((section) => section.id === sectionId ? { ...section, ...changes } : section),
    }));
  }

  async function saveDraft(): Promise<number | null> {
    if (!draft) return null;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await siteContentApi.save(draft, revision);
      setDraft(result.content ? normalizeDraft(result.content) : draft);
      setRevision(result.revision);
      setPublishedRevision(result.publishedRevision);
      setDirty(false);
      setNotice("Rascunho salvo. As mudanças ainda não estão no site público.");
      return result.revision;
    } catch (reason) {
      setError(getApiErrorMessage(reason, "Não foi possível salvar. Recarregue o conteúdo antes de tentar novamente."));
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function publishDraft() {
    let currentRevision = revision;
    if (dirty) {
      const savedRevision = await saveDraft();
      if (savedRevision === null) return;
      currentRevision = savedRevision;
    }
    setPublishing(true);
    setError("");
    setNotice("");
    try {
      const result = await siteContentApi.publish(currentRevision);
      setPublishedRevision(result.publishedRevision);
      setNotice("Conteúdo publicado no site institucional.");
    } catch (reason) {
      setError(getApiErrorMessage(reason, "Não foi possível publicar. Recarregue o conteúdo e tente novamente."));
    } finally {
      setPublishing(false);
    }
  }

  return (
    <main id="institutional-site-editor" className={styles.editor} data-component="institutional-site-editor">
      <header className={styles.header}>
        <button id="institutional-editor-back" type="button" className={styles.back} onClick={() => router.push("/integracoes")}>
          <LuArrowLeft aria-hidden="true" /> Integrações
        </button>
        <div className={styles.headingRow}>
          <div>
            <span className={styles.eyebrow}>CONTEÚDO DO SITE</span>
            <h1>Site institucional</h1>
            <p>Organize páginas, atualize o carrossel e crie seções com texto, imagem ou vídeo.</p>
          </div>
          <a className={styles.viewSite} href={institutionalSiteUrl} target="_blank" rel="noreferrer">
            <LuExternalLink aria-hidden="true" /> Abrir site
          </a>
        </div>
      </header>

      <div className={styles.statusBar}>
        <span className={publishedRevision === null ? styles.statusDraft : styles.statusPublished}>
          <i aria-hidden="true" /> {publishedRevision === null ? "Ainda não publicado pelo editor" : `Publicado · revisão ${publishedRevision}`}
        </span>
        <span>{dirty ? "Alterações não salvas" : `Rascunho · revisão ${revision}`}</span>
      </div>

      {error && <div className={styles.error} role="alert">{error}<button type="button" onClick={() => void loadDraft()}>Recarregar</button></div>}
      {notice && <div className={styles.notice} role="status"><LuCheck aria-hidden="true" />{notice}</div>}
      {!loading && !canManage && <div className={styles.error} role="status">Seu perfil pode visualizar o conteúdo, mas apenas ADMIN ou MANAGER pode salvar e publicar.</div>}

      <div className={styles.workspace}>
        <nav className={styles.pageNav} aria-label="Páginas do site institucional">
          <span className={styles.navTitle}>PÁGINAS</span>
          {draft && (
            <section id="institutional-maintenance-control" className={styles.maintenanceCard} aria-labelledby="institutional-maintenance-title" data-state={draft.maintenanceMode ? "enabled" : "disabled"}>
              <div className={styles.maintenanceHeading}>
                <LuWrench aria-hidden="true" />
                <div>
                  <strong id="institutional-maintenance-title">Nosso site está passando por melhorias</strong>
                  <small>{draft.maintenanceMode ? "Ligada no rascunho" : "Desligada no rascunho"}</small>
                </div>
              </div>
              <button
                id="institutional-maintenance-toggle"
                className={`${styles.maintenanceSwitch}${draft.maintenanceMode ? ` ${styles.maintenanceSwitchActive}` : ""}`}
                type="button"
                role="switch"
                aria-checked={draft.maintenanceMode}
                aria-label={draft.maintenanceMode ? "Desativar página de melhorias" : "Ativar página de melhorias"}
                onClick={() => updateDraft((current) => ({ ...current, maintenanceMode: !current.maintenanceMode }))}
                disabled={!canManage || saving || publishing}
              >
                <span aria-hidden="true" />
                <span>{draft.maintenanceMode ? "Ativa" : "Inativa"}</span>
              </button>
              <p>Publique as alterações para aplicar o modo de melhorias no site.</p>
            </section>
          )}
          {institutionalPages.map((page) => (
            <button
              key={page.slug}
              id={`institutional-page-${page.slug}-select`}
              type="button"
              className={selectedSlug === page.slug ? styles.selectedPage : ""}
              aria-current={selectedSlug === page.slug ? "page" : undefined}
              onClick={() => setSelectedSlug(page.slug)}
            >
              <span>{page.title}</span><small>{page.path}</small>
            </button>
          ))}
        </nav>

        <section className={styles.contentPanel} aria-labelledby="institutional-page-title">
          {loading || !draft || !selectedPage ? (
            <div className={styles.loading}><LuLoaderCircle aria-hidden="true" />Carregando conteúdo do site…</div>
          ) : (
            <>
              <div className={styles.pageHeading}>
                <div><span className={styles.eyebrow}>EDITANDO PÁGINA</span><h2 id="institutional-page-title">{selectedPage.title}</h2></div>
                <span className={styles.sectionCount}>{selectedPage.sections.length} seções</span>
              </div>

              {selectedSlug === "home" && (
                <section className={styles.carouselEditor} aria-labelledby="institutional-carousel-title">
                  <div className={styles.subsectionHeading}>
                    <div><span className={styles.eyebrow}>DESTAQUES</span><h3 id="institutional-carousel-title">Carrossel da página inicial</h3><p>Troque imagens, ajuste o texto, inclua vídeo e altere a ordem dos slides.</p></div>
                    <button id="institutional-slide-add" type="button" className={styles.secondaryAction} onClick={addSlide} disabled={draft.heroSlides.length >= 20}><LuPlus aria-hidden="true" /> Adicionar slide</button>
                  </div>
                  <section id="institutional-carousel-preview" className={styles.carouselPreview} aria-labelledby="institutional-carousel-preview-title">
                    <div className={styles.previewHeading}>
                      <div><span className={styles.eyebrow}>PRÉVIA DO SITE</span><h4 id="institutional-carousel-preview-title">Destaques publicados</h4><p>Esta prévia mostra a última versão publicada. As alterações do rascunho aparecem no site depois de publicar.</p></div>
                      <a id="institutional-carousel-preview-open" className={styles.previewLink} href={`${institutionalSiteUrl}/#inicio`} target="_blank" rel="noreferrer"><LuExternalLink aria-hidden="true" /> Abrir seção</a>
                    </div>
                    <div className={styles.previewFrame}>
                      <iframe id="institutional-carousel-preview-frame" src={`${institutionalSiteUrl}/#inicio`} title="Carrossel de destaques publicado no site institucional" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
                    </div>
                  </section>
                  <div className={styles.slideList}>
                    {draft.heroSlides.map((slide, index) => (
                      <article key={slide.id} id={`institutional-slide-${slide.id}`} className={styles.slideCard}>
                        <div className={styles.cardToolbar}>
                          <strong><span>{String(index + 1).padStart(2, "0")}</span> {slide.title || "Slide sem título"}</strong>
                          <div>
                            <button id={`institutional-slide-${slide.id}-move-up`} type="button" aria-label={`Mover slide ${index + 1} para cima`} onClick={() => moveSlide(index, -1)} disabled={index === 0}><LuArrowUp aria-hidden="true" /></button>
                            <button id={`institutional-slide-${slide.id}-move-down`} type="button" aria-label={`Mover slide ${index + 1} para baixo`} onClick={() => moveSlide(index, 1)} disabled={index === draft.heroSlides.length - 1}><LuArrowDown aria-hidden="true" /></button>
                            <button id={`institutional-slide-${slide.id}-remove`} type="button" aria-label={`Remover slide ${index + 1}`} onClick={() => updateDraft((current) => ({ ...current, heroSlides: current.heroSlides.filter((item) => item.id !== slide.id) }))} disabled={draft.heroSlides.length <= 1}><LuTrash2 aria-hidden="true" /></button>
                          </div>
                        </div>
                        <div className={styles.slideFields}>
                          <label className={styles.field}>Título<input id={`institutional-slide-${slide.id}-title`} maxLength={120} value={slide.title} onChange={(event) => updateSlide(slide.id, { title: event.target.value })} /></label>
                          <label className={styles.field}>Texto<textarea id={`institutional-slide-${slide.id}-text`} rows={3} maxLength={1000} value={slide.text} onChange={(event) => updateSlide(slide.id, { text: event.target.value })} /></label>
                          <div className={styles.mediaGrid}>
                            <ImageField id={`slide-${slide.id}-desktop`} label="Imagem desktop" value={slide.image} onChange={(image) => updateSlide(slide.id, { image })} disabled={!canManage} />
                            <ImageField id={`slide-${slide.id}-mobile`} label="Imagem mobile" value={slide.mobileImage} onChange={(mobileImage) => updateSlide(slide.id, { mobileImage })} disabled={!canManage} />
                          </div>
                          <div className={styles.inlineFields}>
                            <label className={styles.field}>Descrição da imagem<input id={`institutional-slide-${slide.id}-alt`} maxLength={300} value={slide.imageAlt} onChange={(event) => updateSlide(slide.id, { imageAlt: event.target.value })} /></label>
                            <label className={styles.field}>Posição da imagem<input id={`institutional-slide-${slide.id}-position`} maxLength={80} value={slide.position} onChange={(event) => updateSlide(slide.id, { position: event.target.value })} placeholder="68% center" /></label>
                          </div>
                          <label className={styles.field}>Alinhamento do texto<select id={`institutional-slide-${slide.id}-side`} value={slide.side} onChange={(event) => updateSlide(slide.id, { side: event.target.value as "left" | "right" })}><option value="left">À esquerda</option><option value="right">À direita</option></select></label>
                          <label className={styles.field}><span className={styles.fieldIcon}><LuVideo aria-hidden="true" /> Vídeo opcional (YouTube, Vimeo ou MP4/WebM)</span><input id={`institutional-slide-${slide.id}-video`} type="url" value={slide.videoUrl} onChange={(event) => updateSlide(slide.id, { videoUrl: event.target.value })} placeholder="https://…" /></label>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              <section className={styles.sectionsEditor} aria-labelledby="institutional-sections-title">
                <div className={styles.subsectionHeading}>
                  <div><span className={styles.eyebrow}>CONTEÚDO COMPLEMENTAR</span><h3 id="institutional-sections-title">Seções desta página</h3><p>As seções publicadas aparecem ao final do conteúdo atual da página.</p></div>
                  <div className={styles.addActions}>
                    <button id={`institutional-${selectedSlug}-section-add-text`} type="button" onClick={() => addSection("text")} disabled={selectedPage.sections.length >= 40}><LuType aria-hidden="true" /> Texto</button>
                    <button id={`institutional-${selectedSlug}-section-add-image`} type="button" onClick={() => addSection("image")} disabled={selectedPage.sections.length >= 40}><LuImage aria-hidden="true" /> Imagem</button>
                    <button id={`institutional-${selectedSlug}-section-add-video`} type="button" onClick={() => addSection("video")} disabled={selectedPage.sections.length >= 40}><LuVideo aria-hidden="true" /> Vídeo</button>
                  </div>
                </div>
                {selectedPage.sections.length === 0 ? (
                  <div className={styles.emptySections}><LuFileImage aria-hidden="true" /><strong>Nenhuma seção adicional</strong><span>Adicione texto, imagem ou vídeo para esta página.</span></div>
                ) : (
                  <div className={styles.sectionList}>
                    {selectedPage.sections.map((section, index) => (
                      <article key={section.id} className={styles.sectionCard} id={`institutional-section-${selectedSlug}-${section.id}`}>
                        <div className={styles.cardToolbar}>
                          <strong>{section.type === "text" ? <LuType aria-hidden="true" /> : section.type === "image" ? <LuImage aria-hidden="true" /> : <LuVideo aria-hidden="true" />} Seção {index + 1} · {section.type === "text" ? "Texto" : section.type === "image" ? "Imagem" : "Vídeo"}</strong>
                          <div>
                            <button id={`institutional-section-${section.id}-move-up`} type="button" aria-label={`Mover seção ${index + 1} para cima`} onClick={() => updatePage((page) => ({ ...page, sections: moveItem(page.sections, index, index - 1) }))} disabled={index === 0}><LuArrowUp aria-hidden="true" /></button>
                            <button id={`institutional-section-${section.id}-move-down`} type="button" aria-label={`Mover seção ${index + 1} para baixo`} onClick={() => updatePage((page) => ({ ...page, sections: moveItem(page.sections, index, index + 1) }))} disabled={index === selectedPage.sections.length - 1}><LuArrowDown aria-hidden="true" /></button>
                            <button id={`institutional-section-${section.id}-remove`} type="button" aria-label={`Remover seção ${index + 1}`} onClick={() => updatePage((page) => ({ ...page, sections: page.sections.filter((item) => item.id !== section.id) }))}><LuTrash2 aria-hidden="true" /></button>
                          </div>
                        </div>
                        <label className={styles.field}>Título<input id={`institutional-section-${section.id}-title`} maxLength={160} value={section.title} onChange={(event) => updateSection(section.id, { title: event.target.value })} /></label>
                        {section.type !== "image" && <label className={styles.field}>Texto<textarea id={`institutional-section-${section.id}-text`} rows={4} maxLength={10000} value={section.body} onChange={(event) => updateSection(section.id, { body: event.target.value })} /></label>}
                        {section.type === "image" && <ImageField id={`section-${section.id}`} label="Imagem da seção" value={section.image} onChange={(image) => updateSection(section.id, { image })} disabled={!canManage} />}
                        {section.type === "image" && <label className={styles.field}>Descrição da imagem<input id={`institutional-section-${section.id}-alt`} maxLength={300} value={section.imageAlt} onChange={(event) => updateSection(section.id, { imageAlt: event.target.value })} /></label>}
                        {section.type === "video" && <label className={styles.field}><span className={styles.fieldIcon}><LuMonitorPlay aria-hidden="true" /> Link de vídeo (YouTube, Vimeo ou MP4/WebM)</span><input id={`institutional-section-${section.id}-video`} type="url" value={section.videoUrl} onChange={(event) => updateSection(section.id, { videoUrl: event.target.value })} placeholder="https://…" /></label>}
                        <label className={styles.toggle}><input id={`institutional-section-${section.id}-enabled`} type="checkbox" checked={section.enabled} onChange={(event) => updateSection(section.id, { enabled: event.target.checked })} /><span>Seção visível após a publicação</span></label>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </section>
      </div>

      <footer className={styles.actions}>
        <span>{dirty ? "Salve o rascunho antes de sair." : "As alterações ficam em rascunho até a publicação."}</span>
        <div>
          <button id="institutional-content-reload" type="button" className={styles.secondaryAction} onClick={() => void loadDraft()} disabled={loading || saving || publishing}><LuRefreshCw aria-hidden="true" /> Recarregar</button>
          <button id="institutional-content-save" type="button" className={styles.secondaryAction} onClick={() => void saveDraft()} disabled={!canManage || loading || saving || publishing || !dirty}><LuSave aria-hidden="true" /> {saving ? "Salvando…" : "Salvar rascunho"}</button>
          <button id="institutional-content-publish" type="button" className={styles.primaryAction} onClick={() => void publishDraft()} disabled={!canManage || loading || saving || publishing || !draft}><LuCheck aria-hidden="true" /> {publishing ? "Publicando…" : "Publicar no site"}</button>
        </div>
      </footer>
    </main>
  );
}

function ImageField({ id, label, value, onChange, disabled = false }: { id: string; label: string; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    if (!(["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type))) {
      setError("Escolha uma imagem JPG, PNG, WebP ou GIF.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      onChange(await siteContentApi.uploadImage(file));
    } catch (reason) {
      setError(getApiErrorMessage(reason, "Não foi possível enviar esta imagem."));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className={styles.imageField}>
      <label className={styles.field} htmlFor={`${id}-url`}>{label}<input id={`${id}-url`} value={value} onChange={(event) => onChange(event.target.value)} placeholder="/caminho-da-imagem ou https://…" disabled={disabled} /></label>
      <label className={styles.uploadButton} htmlFor={`${id}-file`}><LuUpload aria-hidden="true" />{uploading ? "Enviando…" : "Enviar imagem"}<input id={`${id}-file`} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} disabled={disabled || uploading} /></label>
      {value && (
        <div className={styles.imagePreview}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Uploaded media can use any authenticated backend origin. */}
          <img src={value} alt="" />
          <span>Prévia</span>
        </div>
      )}
      {error && <span className={styles.fieldError} role="alert">{error}</span>}
    </div>
  );
}

function moveItem<T>(items: T[], from: number, to: number) {
  if (to < 0 || to >= items.length || from === to) return items;
  const result = [...items];
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
}

function createContentId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function normalizeDraft(value: InstitutionalSiteDraft): InstitutionalSiteDraft {
  const pageBySlug = new Map((value.pages || []).map((page) => [page.slug, page]));
  return {
    maintenanceMode: value.maintenanceMode === true,
    heroSlides: Array.isArray(value.heroSlides) && value.heroSlides.length ? value.heroSlides : structuredClone(emptyInstitutionalDraft.heroSlides),
    pages: institutionalPages.map(({ slug, title }) => ({ ...pageBySlug.get(slug), slug, title, sections: pageBySlug.get(slug)?.sections || [] })),
  };
}
