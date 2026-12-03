"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { FaFacebookF, FaInstagram, FaTiktok, FaYoutube } from "react-icons/fa6";
import {
  FiExternalLink,
  FiImage,
  FiPlus,
  FiSave,
  FiStar,
  FiTrash2,
  FiUpload,
  FiUser,
  FiX,
} from "react-icons/fi";
import type {
  Affiliate,
  AffiliateCoverSuggestion,
  AffiliateSocialNetwork,
  City,
} from "@/lib/api";
import {
  buscarCapasAfiliado,
  buscarEstatisticasAfiliado,
  criarAfiliado,
  editarAfiliado,
  getApiErrorMessage,
} from "@/lib/api";
import Avatar from "@/components/profile/Avatar";
import styles from "./AffiliateProfileEditor.module.css";
import netboxLogo from "../../../public/logo.jpg";

const FALLBACK_COVER = "/affiliate-cover-cerrado.png";
const DEFAULT_SOCIALS = ["Instagram", "Facebook", "TikTok", "YouTube"];
const PLATFORM_ICONS = {
  Instagram: { Icon: FaInstagram, className: "platformIconInstagram" },
  Facebook: { Icon: FaFacebookF, className: "platformIconFacebook" },
  TikTok: { Icon: FaTiktok, className: "platformIconTikTok" },
  YouTube: { Icon: FaYoutube, className: "platformIconYouTube" },
};
type EditorForm = {
  name: string;
  email: string;
  phone: string;
  city: string;
  photoUrl: string;
  coverUrl: string;
  coverCredit: string;
  coverSourceUrl: string;
  contractNotes: string;
  contractValue: string;
  rating: string;
  ratingMode: "AUTO" | "MANUAL";
  socialNetworks: AffiliateSocialNetwork[];
};
type Props = {
  mode: "create" | "edit";
  affiliate?: Affiliate | null;
  cities: City[];
  canEditCommercial: boolean;
  onCancel: () => void;
  onSaved: (affiliate: Affiliate) => void;
  onDelete?: () => void;
};

function createForm(affiliate?: Affiliate | null): EditorForm {
  const socials = Array.isArray(affiliate?.socialNetworks)
    ? affiliate.socialNetworks
    : [];
  const existing = new Set(socials.map((social) => social.platform));
  return {
    name: affiliate?.name || "",
    email: affiliate?.email || "",
    phone: affiliate?.phone || "",
    city: affiliate?.city || "",
    photoUrl: affiliate?.photoUrl || "",
    coverUrl: affiliate?.coverUrl || FALLBACK_COVER,
    coverCredit: affiliate?.coverCredit || "",
    coverSourceUrl: affiliate?.coverSourceUrl || "",
    contractNotes: affiliate?.contractNotes || "",
    contractValue:
      affiliate?.contractValue == null ? "" : String(affiliate.contractValue),
    rating: affiliate?.rating == null ? "" : String(affiliate.rating),
    ratingMode: affiliate?.ratingMode || "MANUAL",
    socialNetworks: [
      ...socials,
      ...DEFAULT_SOCIALS.filter((platform) => !existing.has(platform)).map(
        (platform) => ({ platform, username: "", profileUrl: "" }),
      ),
    ],
  };
}

export default function AffiliateProfileEditor({
  mode,
  affiliate,
  cities,
  canEditCommercial,
  onCancel,
  onSaved,
  onDelete,
}: Props) {
  const [form, setForm] = useState(() => createForm(affiliate));
  const [saving, setSaving] = useState(false);
  const [ratingLoading, setRatingLoading] = useState(false);
  const [error, setError] = useState("");
  const [coverDialogOpen, setCoverDialogOpen] = useState(false);
  const [coverSearch, setCoverSearch] = useState("");
  const [coverSuggestions, setCoverSuggestions] = useState<
    AffiliateCoverSuggestion[]
  >([]);
  const [pendingCover, setPendingCover] =
    useState<AffiliateCoverSuggestion | null>(null);
  const [coverLoading, setCoverLoading] = useState(false);
  const [coverMessage, setCoverMessage] = useState("");
  const [crop, setCrop] = useState<{
    target: "photoUrl" | "coverUrl";
    source: string;
    zoom: number;
  } | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!window.location.hash) return;
    const timer = window.setTimeout(
      () =>
        document
          .querySelector(window.location.hash)
          ?.scrollIntoView({ behavior: "smooth", block: "center" }),
      80,
    );
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (affiliate?.coverUrl) return;
    let cancelled = false;
    void buscarCapasAfiliado("")
      .then((result) => {
        if (cancelled || !result.photos.length) return;
        const suggestion =
          result.photos[Math.floor(Math.random() * result.photos.length)];
        setForm((current) => ({
          ...current,
          coverUrl: suggestion.url,
          coverCredit: suggestion.credit,
          coverSourceUrl: suggestion.sourceUrl,
        }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [affiliate]);
  const setField = <K extends keyof EditorForm>(key: K, value: EditorForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (form.ratingMode !== "AUTO" || !affiliate?.id) return;
    let cancelled = false;
    setRatingLoading(true);
    void buscarEstatisticasAfiliado(affiliate.id)
      .then((stats) => {
        if (cancelled) return;
        const conversionRate =
          stats.totalClicks > 0
            ? stats.totalConversions / stats.totalClicks
            : 0;
        setForm((current) => ({
          ...current,
          rating: String(Math.min(5, Math.round(conversionRate * 5000) / 100)),
        }));
      })
      .catch(() => {
        if (!cancelled)
          setError(
            "Não foi possível calcular a nota automática com os dados de desempenho.",
          );
      })
      .finally(() => {
        if (!cancelled) setRatingLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [affiliate?.id, form.ratingMode]);

  async function searchCovers(query: string, chooseRandom = false) {
    setCoverLoading(true);
    setCoverMessage("");
    try {
      const result = await buscarCapasAfiliado(query);
      setCoverSuggestions(result.photos);
      if (chooseRandom && result.photos.length)
        setPendingCover(
          result.photos[Math.floor(Math.random() * result.photos.length)],
        );
      if (!result.integrationAvailable)
        setCoverMessage(
          "A busca de paisagens está indisponível no momento. A capa padrão e o envio manual continuam disponíveis.",
        );
      else if (!result.photos.length)
        setCoverMessage("Nenhuma paisagem encontrada. Tente outro termo.");
    } catch (reason) {
      setCoverSuggestions([]);
      setCoverMessage(
        getApiErrorMessage(
          reason,
          "Não foi possível carregar a galeria. Confira a conexão do backend e tente novamente.",
        ),
      );
    } finally {
      setCoverLoading(false);
    }
  }

  function selectImage(
    file: File | undefined,
    target: "photoUrl" | "coverUrl",
  ) {
    if (!file) return;
    if (
      !/image\/(jpeg|png|webp)/i.test(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setError("Envie uma imagem JPG, PNG ou WebP de até 10 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const source = String(reader.result || "");
      const image = new window.Image();
      image.onload = () => setCrop({ target, source, zoom: 1 });
      image.onerror = () => setError("Não foi possível abrir a imagem.");
      image.src = source;
    };
    reader.onerror = () => setError("Não foi possível ler a imagem.");
    reader.readAsDataURL(file);
  }

  function confirmCrop() {
    if (!crop) return;
    const image = new window.Image();
    image.onload = () => {
      const width = crop.target === "photoUrl" ? 512 : 1600;
      const height = crop.target === "photoUrl" ? 512 : 600;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) return;
      const scale =
        Math.max(width / image.width, height / image.height) * crop.zoom;
      const drawWidth = image.width * scale;
      const drawHeight = image.height * scale;
      context.drawImage(
        image,
        (width - drawWidth) / 2,
        (height - drawHeight) / 2,
        drawWidth,
        drawHeight,
      );
      const result = canvas.toDataURL("image/jpeg", 0.78);
      setField(crop.target, result);
      if (crop.target === "coverUrl") {
        setField("coverCredit", "Imagem enviada");
        setField("coverSourceUrl", "");
      }
      setCrop(null);
      setError("");
    };
    image.src = crop.source;
  }

  function updateSocial(
    index: number,
    key: "username" | "profileUrl" | "platform",
    value: string,
  ) {
    setForm((current) => ({
      ...current,
      socialNetworks: current.socialNetworks.map((social, socialIndex) =>
        socialIndex === index ? { ...social, [key]: value } : social,
      ),
    }));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (ratingLoading) {
      setError("Aguarde o cálculo da nota automática terminar.");
      return;
    }
    if (!form.name.trim() || !form.email.trim()) {
      setError("Nome e e-mail são obrigatórios.");
      return;
    }
    const digits = form.phone.replace(/\D/g, "");
    if (form.phone.trim() && (digits.length < 10 || digits.length > 15)) {
      setError("Informe telefone com DDD e código do país.");
      return;
    }
    const socialError = form.socialNetworks.find(
      (item) => item.profileUrl && !/^https?:\/\//i.test(item.profileUrl),
    );
    if (socialError) {
      setError(
        `O link de ${socialError.platform} precisa começar com http:// ou https://.`,
      );
      return;
    }
    const normalizedValue = form.contractValue.trim()
      ? Number(form.contractValue.replace(",", "."))
      : null;
    const normalizedRating = form.rating.trim()
      ? Number(form.rating.replace(",", "."))
      : null;
    if (
      canEditCommercial &&
      normalizedValue !== null &&
      (!Number.isFinite(normalizedValue) || normalizedValue < 0)
    ) {
      setError("Informe um valor de contrato válido.");
      return;
    }
    if (
      canEditCommercial &&
      normalizedRating !== null &&
      (!Number.isFinite(normalizedRating) ||
        normalizedRating < 0 ||
        normalizedRating > 5)
    ) {
      setError("A nota deve ficar entre 0 e 5.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        city: form.city,
        photoUrl: form.photoUrl || "",
        coverUrl: form.coverUrl || null,
        coverCredit: form.coverCredit || null,
        coverSourceUrl: form.coverSourceUrl || null,
        ...(canEditCommercial
          ? {
              contractNotes: form.contractNotes,
              contractValue: normalizedValue,
              rating: normalizedRating,
              ratingMode: form.ratingMode,
              socialNetworks: form.socialNetworks.filter(
                (item) =>
                  item.platform !== "Outro" || item.username || item.profileUrl,
              ),
            }
          : {}),
      };
      const saved =
        mode === "create"
          ? await criarAfiliado(payload)
          : await editarAfiliado(affiliate!.id, payload);
      onSaved({
        ...createFormToAffiliate(saved, payload),
        active: saved.active,
      });
    } catch (reason) {
      setError(getApiErrorMessage(reason, "Não foi possível salvar o perfil."));
    } finally {
      setSaving(false);
    }
  }

  const canDelete = mode === "edit" && Boolean(onDelete);
  const contractValueDisplay = (value: string) => {
    const digits = value.replace(/\D/g, "");
    if (!digits) return "";
    return (Number(digits) / 100).toFixed(2).replace(".", ",");
  };

  return (
    <main className={styles.page}>
      <header
        id="affiliate-profile-editor-header"
        className={styles.pageHeader}
      >
        <div className={styles.brandMark}>
          <Image
            src={netboxLogo}
            alt="Símbolo da Netbox com foguete"
            width={2048}
            height={2048}
            priority
          />
        </div>
        <div className={styles.pageHeading}>
          <nav aria-label="Caminho">
            <span>Afiliados</span>
            <span aria-hidden="true">/</span>
            <strong>
              {mode === "create" ? "Novo afiliado" : "Editar afiliado"}
            </strong>
          </nav>
          <h1>{mode === "create" ? "Novo afiliado" : "Editar afiliado"}</h1>
          {mode === "edit" && <p>{form.name}</p>}
        </div>
        <div
          id="affiliate-profile-editor-header-actions"
          className={styles.headerActions}
          aria-label="Ações do afiliado"
        >
          {canDelete && (
            <button
              id="affiliate-editor-delete-button"
              type="button"
              className={styles.deleteButton}
              onClick={onDelete}
              aria-label="Excluir afiliado"
              title="Excluir afiliado"
            >
              <FiTrash2 aria-hidden="true" />
              <span>Excluir</span>
            </button>
          )}
          <button
            id="affiliate-editor-cancel-button"
            type="button"
            className={styles.cancelButton}
            onClick={onCancel}
            aria-label="Cancelar edição"
            title="Cancelar"
          >
            <FiX aria-hidden="true" />
            <span>Cancelar</span>
          </button>
          <button
            id="affiliate-editor-save-button"
            type="submit"
            form="affiliate-profile-editor-form"
            className={styles.saveButton}
            disabled={saving}
            aria-label={
              saving
                ? "Salvando alterações"
                : mode === "create"
                  ? "Criar afiliado"
                  : "Salvar alterações"
            }
            title={
              saving
                ? "Salvando alterações"
                : mode === "create"
                  ? "Criar afiliado"
                  : "Salvar alterações"
            }
          >
            <FiSave aria-hidden="true" />
            <span>{saving ? "Salvando" : "Salvar"}</span>
          </button>
        </div>
      </header>
      <form
        id="affiliate-profile-editor-form"
        className={styles.editorGrid}
        onSubmit={save}
      >
        <div className={styles.leftColumn}>
          <section className={styles.panel}>
            <h2>Aparência do perfil</h2>
            <div
              className={styles.coverPreview}
              style={{
                backgroundImage: `url("${form.coverUrl || FALLBACK_COVER}")`,
              }}
            >
              <button
                type="button"
                className={styles.coverEdit}
                aria-label="Editar imagem de capa"
                title="Editar imagem de capa"
                onClick={() => {
                  setCoverDialogOpen(true);
                  void searchCovers("");
                }}
              >
                <FiImage />
              </button>
              {form.coverCredit && (
                <p className={styles.coverCredit}>
                  {form.coverSourceUrl ? (
                    <a
                      href={form.coverSourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {form.coverCredit}
                    </a>
                  ) : (
                    form.coverCredit
                  )}
                </p>
              )}
            </div>
            <div className={styles.identityEdit}>
              <div className={styles.avatarEdit}>
                <Avatar
                  name={form.name || "Afiliado"}
                  photoUrl={form.photoUrl}
                  alt={`Prévia da foto de ${form.name || "afiliado"}`}
                />
                <button
                  type="button"
                  aria-label="Editar foto do afiliado"
                  title="Editar foto do afiliado"
                  onClick={() => photoInput.current?.click()}
                >
                  <FiUser />
                </button>
                {form.photoUrl && (
                  <button
                    type="button"
                    className={styles.removePhotoButton}
                    onClick={() => setField("photoUrl", "")}
                    aria-label="Remover foto do afiliado"
                    title="Remover foto"
                  >
                    <FiTrash2 />
                  </button>
                )}
                <input
                  ref={photoInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(event) =>
                    selectImage(event.target.files?.[0], "photoUrl")
                  }
                />
              </div>
              <label className={styles.notesField}>
                <span>
                  Observações do contrato <small>Informação interna</small>
                </span>
                <textarea
                  value={canEditCommercial ? form.contractNotes : ""}
                  disabled={!canEditCommercial}
                  onChange={(event) =>
                    setField("contractNotes", event.target.value)
                  }
                  placeholder="Descreva as condições e os detalhes do contrato"
                  rows={3}
                />
              </label>
            </div>
          </section>
          <section className={styles.panel}>
            <h2>Dados do afiliado</h2>
            <div className={styles.formFields}>
              <label>
                <span>Nome de exibição</span>
                <input
                  id="affiliate-display-name"
                  value={form.name}
                  onChange={(event) => setField("name", event.target.value)}
                  autoComplete="name"
                  required
                />
              </label>
              <label>
                <span>E-mail</span>
                <input
                  id="affiliate-email"
                  type="email"
                  value={form.email}
                  onChange={(event) => setField("email", event.target.value)}
                  autoComplete="email"
                  required
                />
              </label>
              <label>
                <span>Telefone / WhatsApp</span>
                <input
                  id="affiliate-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(event) => setField("phone", event.target.value)}
                  placeholder="+55 (63) 99999-9999"
                  autoComplete="tel"
                />
              </label>
              <label>
                <span>Cidade</span>
                <select
                  id="affiliate-city"
                  value={form.city}
                  onChange={(event) => setField("city", event.target.value)}
                >
                  <option value="">Selecione a cidade</option>
                  {cities.map((city) => (
                    <option key={city.id} value={city.name}>
                      {city.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>
        </div>
        <div className={styles.rightColumn}>
          <section className={styles.panel}>
            <h2>Contrato e avaliação</h2>
            <div className={styles.commercialFields}>
              <label>
                <span>Valor do contrato</span>
                <div className={styles.inputWithIcon}>
                  <b aria-hidden="true">R$</b>
                  <input
                    id="affiliate-contract-value"
                    inputMode="decimal"
                    value={form.contractValue}
                    onChange={(event) =>
                      setField(
                        "contractValue",
                        contractValueDisplay(event.target.value),
                      )
                    }
                    placeholder="0,00"
                    disabled={!canEditCommercial}
                  />
                </div>
              </label>
              <div className={styles.ratingField}>
                <div className={styles.ratingHeading}>
                  <label id="affiliate-rating-label">
                    Nota do afiliado (0 a 5)
                  </label>
                  <button
                    id="affiliate-rating-mode-toggle"
                    type="button"
                    className={styles.ratingModeToggle}
                    role="switch"
                    aria-checked={form.ratingMode === "AUTO"}
                    aria-labelledby="affiliate-rating-mode-label"
                    disabled={!canEditCommercial}
                    onClick={() =>
                      setField(
                        "ratingMode",
                        form.ratingMode === "AUTO" ? "MANUAL" : "AUTO",
                      )
                    }
                  >
                    <span className={styles.ratingModeTrack}>
                      <span />
                    </span>
                    <span id="affiliate-rating-mode-label">Automática</span>
                  </button>
                </div>
                <small className={styles.ratingHint}>
                  {form.ratingMode === "AUTO"
                    ? "taxa de conversão, com 5 estrelas a partir de 10%."
                    : "Manual: selecione de 1 a 5 estrelas."}
                </small>
                <div
                  className={styles.ratingControl}
                  role="group"
                  aria-labelledby="affiliate-rating-label"
                  aria-busy={ratingLoading}
                >
                  <div className={styles.ratingStars}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        id={`affiliate-rating-star-${star}`}
                        type="button"
                        className={styles.ratingStar}
                        aria-label={`${star} ${star === 1 ? "estrela" : "estrelas"}`}
                        aria-pressed={Number(form.rating) >= star}
                        disabled={
                          !canEditCommercial ||
                          form.ratingMode === "AUTO" ||
                          ratingLoading
                        }
                        onClick={() => setField("rating", String(star))}
                      >
                        <FiStar aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                  <output id="affiliate-rating-value" aria-live="polite">
                    {ratingLoading ? "…" : form.rating || "0"}
                  </output>
                </div>
              </div>
            </div>
          </section>
          <section className={styles.panel}>
            <h2>Redes sociais</h2>
            <div className={styles.socialHeader}>
              <span>Rede</span>
              <span>@usuário</span>
              <span>Link do perfil</span>
            </div>
            <div className={styles.socialRows}>
              {form.socialNetworks.map((social, index) => {
                const socialIcon =
                  PLATFORM_ICONS[
                    social.platform as keyof typeof PLATFORM_ICONS
                  ];
                const isCustomPlatform = !DEFAULT_SOCIALS.includes(
                  social.platform,
                );
                const safeProfileUrl = /^https?:\/\//i.test(social.profileUrl);
                const SocialIcon = socialIcon?.Icon;

                return (
                  <div
                    className={styles.socialRow}
                    key={`${social.platform}-${index}`}
                  >
                    <label
                      className={styles.platformField}
                      title={social.platform}
                    >
                      <span
                        className={`${styles.platformIcon} ${socialIcon ? styles[socialIcon.className] : ""}`}
                      >
                        {SocialIcon ? (
                          <SocialIcon aria-hidden="true" />
                        ) : (
                          <FiExternalLink aria-hidden="true" />
                        )}
                      </span>
                      {isCustomPlatform ? (
                        <input
                          aria-label={`Nome da rede social ${index + 1}`}
                          value={
                            social.platform === "Outro" ? "" : social.platform
                          }
                          onChange={(event) =>
                            updateSocial(index, "platform", event.target.value)
                          }
                          placeholder="Nome da plataforma"
                          disabled={!canEditCommercial}
                        />
                      ) : (
                        <select
                          className={styles.platformSelect}
                          aria-label={`Plataforma atual: ${social.platform}`}
                          value={social.platform}
                          onChange={(event) =>
                            updateSocial(index, "platform", event.target.value)
                          }
                          disabled={!canEditCommercial}
                        >
                          {DEFAULT_SOCIALS.map((platform) => (
                            <option key={platform}>{platform}</option>
                          ))}
                        </select>
                      )}
                    </label>
                    <input
                      aria-label={`Usuário de ${social.platform}`}
                      value={social.username}
                      onChange={(event) =>
                        updateSocial(index, "username", event.target.value)
                      }
                      placeholder="@usuário"
                      disabled={!canEditCommercial}
                    />
                    <div className={styles.socialUrlField}>
                      <input
                        aria-label={`Link do perfil ${social.platform}`}
                        value={social.profileUrl}
                        onChange={(event) =>
                          updateSocial(index, "profileUrl", event.target.value)
                        }
                        placeholder="https://..."
                        disabled={!canEditCommercial}
                      />
                      {safeProfileUrl && (
                        <a
                          href={social.profileUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Prévia do perfil ${social.platform}`}
                          title="Abrir prévia"
                        >
                          <FiExternalLink />
                        </a>
                      )}
                    </div>
                    {canEditCommercial && index >= DEFAULT_SOCIALS.length && (
                      <button
                        type="button"
                        className={styles.removeSocial}
                        onClick={() =>
                          setField(
                            "socialNetworks",
                            form.socialNetworks.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          )
                        }
                        aria-label={`Remover rede ${social.platform}`}
                      >
                        <FiTrash2 />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {canEditCommercial && (
              <button
                type="button"
                className={styles.addSocial}
                onClick={() =>
                  setField("socialNetworks", [
                    ...form.socialNetworks,
                    { platform: "Outro", username: "", profileUrl: "" },
                  ])
                }
              >
                <FiPlus /> Adicionar rede social
              </button>
            )}
            {!canEditCommercial && (
              <p className={styles.permissionHint}>
                Dados comerciais e redes sociais disponíveis para gestores.
              </p>
            )}
          </section>
        </div>
        <div className={styles.formStatus}>
          {error && <p role="alert">{error}</p>}
        </div>
      </form>
      {coverDialogOpen && (
        <div
          className={styles.dialogBackdrop}
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setCoverDialogOpen(false);
          }}
        >
          <section
            className={styles.coverDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="affiliate-cover-dialog-title"
          >
            <header>
              <div>
                <h2 id="affiliate-cover-dialog-title">
                  Escolher imagem de capa
                </h2>
                <p>Busque uma paisagem ou envie sua própria imagem.</p>
              </div>
              <button
                type="button"
                onClick={() => setCoverDialogOpen(false)}
                aria-label="Fechar galeria"
              >
                ×
              </button>
            </header>
            <div className={styles.coverTools}>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void searchCovers(coverSearch);
                }}
              >
                <input
                  value={coverSearch}
                  onChange={(event) => setCoverSearch(event.target.value)}
                  placeholder="Ex.: cerrado, montanhas, pôr do sol"
                  aria-label="Buscar paisagens"
                />
                <button type="submit">Buscar</button>
              </form>
              <button type="button" onClick={() => void searchCovers("", true)}>
                Sortear outra capa
              </button>
              <button type="button" onClick={() => coverInput.current?.click()}>
                <FiUpload /> Enviar imagem
              </button>
              <input
                ref={coverInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={(event) => {
                  selectImage(event.target.files?.[0], "coverUrl");
                  setCoverDialogOpen(false);
                }}
              />
            </div>
            {coverLoading && <p>Buscando paisagens...</p>}
            {coverMessage && (
              <p className={styles.coverMessage}>{coverMessage}</p>
            )}
            {pendingCover && (
              <div className={styles.pendingCover}>
                <img
                  src={pendingCover.url}
                  alt={`Prévia da paisagem de ${pendingCover.photographer}`}
                />
                <span>{pendingCover.credit}</span>
                <button
                  type="button"
                  className={styles.saveButton}
                  onClick={() => {
                    setField("coverUrl", pendingCover.url);
                    setField("coverCredit", pendingCover.credit);
                    setField("coverSourceUrl", pendingCover.sourceUrl);
                    setPendingCover(null);
                    setCoverDialogOpen(false);
                  }}
                >
                  Confirmar escolha
                </button>
              </div>
            )}
            <div className={styles.coverGallery}>
              {coverSuggestions.map((cover) => (
                <button
                  type="button"
                  key={cover.sourceUrl}
                  aria-pressed={pendingCover?.sourceUrl === cover.sourceUrl}
                  onClick={() => setPendingCover(cover)}
                >
                  <img
                    src={cover.url}
                    alt={`Paisagem fotografada por ${cover.photographer}`}
                  />
                  <span>{cover.credit}</span>
                </button>
              ))}
            </div>
            <footer>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={() => setCoverDialogOpen(false)}
              >
                Cancelar
              </button>
            </footer>
          </section>
        </div>
      )}
      {crop && (
        <div className={styles.dialogBackdrop} role="presentation">
          <section
            className={styles.cropDialog}
            role="dialog"
            aria-modal="true"
            aria-label="Ajustar enquadramento"
          >
            <h2>Ajustar enquadramento</h2>
            <div
              className={
                crop.target === "photoUrl"
                  ? styles.cropCircle
                  : styles.cropPanorama
              }
              style={{
                backgroundImage: `url("${crop.source}")`,
                backgroundSize: `${crop.zoom * 100}% auto`,
              }}
            />
            <label>
              Zoom{" "}
              <input
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={crop.zoom}
                onChange={(event) =>
                  setCrop({ ...crop, zoom: Number(event.target.value) })
                }
              />
            </label>
            <div>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={() => setCrop(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.saveButton}
                onClick={confirmCrop}
              >
                Aplicar imagem
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function createFormToAffiliate(saved: Affiliate, payload: Partial<Affiliate>) {
  return { ...saved, ...payload } as Affiliate;
}
