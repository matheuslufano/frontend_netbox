"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { FaWhatsapp } from "react-icons/fa";
import { FaFacebookF, FaInstagram, FaTiktok, FaYoutube } from "react-icons/fa6";
import {
  BsMegaphoneFill,
} from "react-icons/bs";
import {
  FiCheck,
  FiCalendar,
  FiChevronRight,
  FiCopy,
  FiDollarSign,
  FiEdit2,
  FiExternalLink,
  FiFileText,
  FiGlobe,
  FiLink,
  FiMousePointer,
  FiSearch,
  FiRefreshCw,
  FiStar,
  FiTarget,
  FiTrash2,
  FiUser,
  FiUsers,
} from "react-icons/fi";
import Avatar from "@/components/profile/Avatar";
import type {
  Campaign,
  CampaignConversionEvent,
  CampaignLink,
  CampaignClickEvent,
  Affiliate,
  AffiliateStats,
  WhatsAppLinkItem,
} from "@/lib/api";
import {
  apagarLink,
  apagarLinkWhatsApp,
  buscarEstatisticasAfiliado,
  editarLink,
  editarLinkWhatsApp,
  getApiErrorMessage,
  listarAfiliados,
  listarLinksWhatsApp,
} from "@/lib/api";
import {
  EmptyState,
  ReportKpiCard,
  ReportSection,
  reportStyles as styles,
} from "./ReportsUi";
import { Timeline } from "./ClicksReport";

const SOCIAL_ICONS = {
  Instagram: { Icon: FaInstagram, className: "socialIconInstagram" },
  Facebook: { Icon: FaFacebookF, className: "socialIconFacebook" },
  TikTok: { Icon: FaTiktok, className: "socialIconTikTok" },
  YouTube: { Icon: FaYoutube, className: "socialIconYouTube" },
};

type Period = "all" | "today" | "7" | "30" | "custom";
type RankedLink = {
  link: CampaignLink;
  campaign: Campaign;
  clicks: number;
  events: CampaignConversionEvent[];
  attendances: number;
  leads: number;
  conversions: number;
  rate: number;
};

export default function AffiliateLinkReport({
  campaigns,
  onRefresh,
}: {
  campaigns: Campaign[];
  onRefresh: () => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [period, setPeriod] = useState<Period>("30");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [affiliateProfiles, setAffiliateProfiles] = useState<Affiliate[]>([]);
  const [copied, setCopied] = useState(false);
  const [copiedLinkId, setCopiedLinkId] = useState<number | null>(null);
  const [editingRow, setEditingRow] = useState<RankedLink | null>(null);
  const [editName, setEditName] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editMessage, setEditMessage] = useState("");
  const [editError, setEditError] = useState("");
  const [savingLink, setSavingLink] = useState(false);
  const [busyLinkId, setBusyLinkId] = useState<number | null>(null);
  const [linkActionFeedback, setLinkActionFeedback] = useState("");
  const [refreshingLinks, setRefreshingLinks] = useState(false);
  const [affiliateLinkData, setAffiliateLinkData] = useState<{
    affiliateId: number;
    stats: AffiliateStats;
    whatsappConfigs: WhatsAppLinkItem[];
  } | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const calendarControlRef = useRef<HTMLDivElement>(null);
  const [selectedAffiliateId, setSelectedAffiliateId] = useState<number | null>(
    () => readSelectedId("affiliateId"),
  );
  const [selectedLinkId, setSelectedLinkId] = useState<number | null>(() =>
    readSelectedId("linkId"),
  );
  useEffect(() => {
    const affiliate = Number(searchParams.get("affiliateId"));
    const link = Number(searchParams.get("linkId"));
    const requestedPeriod = searchParams.get("period");
    const timer = window.setTimeout(() => {
      if (Number.isInteger(affiliate) && affiliate > 0)
        setSelectedAffiliateId(affiliate);
      if (Number.isInteger(link) && link > 0) setSelectedLinkId(link);
      if (["all", "today", "7", "30", "custom"].includes(requestedPeriod || ""))
        setPeriod(requestedPeriod as Period);
      setFrom(searchParams.get("from") || "");
      setTo(searchParams.get("to") || "");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [searchParams]);
  useEffect(() => {
    let cancelled = false;
    void listarAfiliados()
      .then((profiles) => {
        if (!cancelled) setAffiliateProfiles(profiles);
      })
      .catch(() => {
        if (!cancelled) setAffiliateProfiles([]);
      });
    const roleTimer = window.setTimeout(() => {
      try {
        setCurrentUserRole(
          JSON.parse(localStorage.getItem("afiliados_netbox_user") || "null")
            ?.role || "",
        );
      } catch {
        setCurrentUserRole("");
      }
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(roleTimer);
    };
  }, []);

  const bounds = useMemo(
    () => periodBounds(period, from, to),
    [period, from, to],
  );
  const currentQuery = searchParams.toString();
  useEffect(() => {
    const params = new URLSearchParams(currentQuery);
    if (period) params.set("period", period);
    else params.delete("period");
    if (from) params.set("from", from);
    else params.delete("from");
    if (to) params.set("to", to);
    else params.delete("to");
    const nextQuery = params.toString();
    if (nextQuery === currentQuery) return;

    router.replace(`/links-campanhas/relatorios/link?${nextQuery}`, {
      scroll: false,
    });
  }, [currentQuery, from, period, router, to]);
  useEffect(() => {
    if (!calendarOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!calendarControlRef.current?.contains(event.target as Node))
        setCalendarOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCalendarOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [calendarOpen]);
  const allRows = useMemo(
    () =>
      campaigns
        .flatMap((campaign) =>
          campaign.links.map((link) => buildRankedLink(link, campaign, bounds)),
        )
        .sort(
          (a, b) =>
            b.conversions - a.conversions ||
            b.attendances - a.attendances ||
            b.clicks - a.clicks,
        ),
    [bounds, campaigns],
  );

  const linkedAffiliates = [
    ...new Map(
      allRows
        .filter((row) => row.link.affiliate)
        .map((row) => [row.link.affiliate!.id, row.link.affiliate!]),
    ).values(),
  ].map(
    (affiliate) =>
      ({
        id: affiliate.id,
        name: affiliate.name,
        email: affiliate.email ?? null,
        phone: null,
        city: affiliate.city ?? null,
        photoUrl: affiliate.photoUrl ?? null,
        coverUrl: null,
        coverCredit: null,
        coverSourceUrl: null,
        contractNotes: null,
        contractValue: null,
        rating: null,
        ratingMode: "MANUAL",
        socialNetworks: [],
        active: true,
      }) satisfies Affiliate,
  );
  const affiliates = Array.from(
    new Map(
      [...linkedAffiliates, ...affiliateProfiles].map((affiliate) => [
        affiliate.id,
        affiliate,
      ]),
    ).values(),
  ).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const activeAffiliateId =
    selectedAffiliateId &&
    affiliates.some((affiliate) => affiliate.id === selectedAffiliateId)
      ? selectedAffiliateId
      : affiliates[0]?.id || null;
  const activeAffiliate =
    affiliates.find((affiliate) => affiliate.id === activeAffiliateId) || null;
  useEffect(() => {
    if (!activeAffiliateId) return;
    let cancelled = false;
    void Promise.allSettled([
      buscarEstatisticasAfiliado(activeAffiliateId),
      listarLinksWhatsApp(),
    ])
      .then(([statsResult, configsResult]) => {
        if (cancelled) return;
        if (statsResult.status !== "fulfilled") return;
        setAffiliateLinkData({
          affiliateId: activeAffiliateId,
          stats: statsResult.value,
          whatsappConfigs: configsResult.status === "fulfilled" ? configsResult.value : [],
        });
      });
    return () => { cancelled = true; };
  }, [activeAffiliateId, campaigns]);
  const affiliateLinkStats = affiliateLinkData?.affiliateId === activeAffiliateId
    ? affiliateLinkData.stats
    : null;
  const whatsappLinkConfigs = affiliateLinkData?.affiliateId === activeAffiliateId
    ? affiliateLinkData.whatsappConfigs
    : [];
  const affiliateStatsRows = useMemo(
    () => buildAffiliateStatsRows(affiliateLinkStats, activeAffiliate, bounds, allRows),
    [activeAffiliate, affiliateLinkStats, allRows, bounds],
  );
  const rows = [...allRows, ...affiliateStatsRows].filter(
    (row) => row.link.affiliate?.id === activeAffiliateId,
  );
  const selected = selectedLinkId === null
    ? aggregateAffiliateRows(rows)
    : rows.find(
        (row) => row.link.id === selectedLinkId && row.link.affiliate?.id === selectedAffiliateId,
      ) || null;
  const affiliateLinks = selected ? rows : [];

  const automaticRating = affiliateLinkStats
    ? Math.min(5, Math.round((affiliateLinkStats.totalClicks > 0
      ? affiliateLinkStats.totalConversions / affiliateLinkStats.totalClicks
      : 0) * 5000) / 100)
    : null;

  function selectRow(row: RankedLink, navigate = true) {
    const nextAffiliateId = row.link.affiliate?.id || null;
    setSelectedAffiliateId(nextAffiliateId);
    setSelectedLinkId(row.link.id);
    if (navigate && nextAffiliateId) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("affiliateId", String(nextAffiliateId));
      params.set("linkId", String(row.link.id));
      router.push(`/links-campanhas/relatorios/link?${params.toString()}`, {
        scroll: false,
      });
    }
  }

  function selectAffiliate(nextAffiliateId: number) {
    setSelectedAffiliateId(nextAffiliateId);
    setSelectedLinkId(null);
    setPeriod("all");
    setFrom("");
    setTo("");
    setCalendarOpen(false);
    const params = new URLSearchParams(searchParams.toString());
    params.set("affiliateId", String(nextAffiliateId));
    params.delete("campaignId");
    params.delete("status");
    params.delete("search");
    params.set("period", "all");
    params.delete("from");
    params.delete("to");
    params.delete("linkId");
    router.push(`/links-campanhas/relatorios/link?${params.toString()}`, {
      scroll: false,
    });
  }

  async function copySelectedLink() {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selected.link.promoLink || selected.link.whatsappLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function copyLink(row: RankedLink) {
    const url = row.link.promoLink || row.link.whatsappLink;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLinkId(row.link.id);
      window.setTimeout(() => setCopiedLinkId((current) => current === row.link.id ? null : current), 1800);
      setLinkActionFeedback("Link copiado.");
    } catch {
      setLinkActionFeedback("Não foi possível copiar o link neste navegador.");
    }
  }

  function openEditLink(row: RankedLink) {
    const config = whatsappLinkConfigs.find((item) => item.link.id === row.link.id && item.name === row.link.name)
      || whatsappLinkConfigs.find((item) => item.link.id === row.link.id);
    setEditingRow(row);
    setEditName(row.link.name || row.link.shortCode);
    setEditUrl(row.link.originalUrl || "");
    setEditMessage(config?.originalMessage || config?.finalMessage || parseWhatsAppDestination(row.link).message);
    setEditError("");
  }

  async function reloadAffiliateLinkData() {
    if (!activeAffiliateId) return;
    const [stats, configs] = await Promise.all([
      buscarEstatisticasAfiliado(activeAffiliateId),
      listarLinksWhatsApp(),
    ]);
    setAffiliateLinkData({ affiliateId: activeAffiliateId, stats, whatsappConfigs: configs });
    onRefresh();
  }

  async function saveEditedLink() {
    if (!editingRow) return;
    const name = editName.trim();
    if (!name) {
      setEditError("Informe o nome do link.");
      return;
    }
    const config = whatsappLinkConfigs.find((item) => item.link.id === editingRow.link.id && item.name === editingRow.link.name)
      || whatsappLinkConfigs.find((item) => item.link.id === editingRow.link.id);
    const isWhatsAppLink = editingRow.link.linkType === "whatsapp" || Boolean(config);
    if (isWhatsAppLink && !config) {
      setEditError("A configuração deste link do WhatsApp não foi encontrada.");
      return;
    }
    if (!isWhatsAppLink && !editUrl.trim()) {
      setEditError("Informe o endereço de destino.");
      return;
    }
    setSavingLink(true);
    setEditError("");
    try {
      if (isWhatsAppLink && config) {
        await editarLinkWhatsApp(config.id, {
          name,
          message: editMessage,
          affiliateId: config.affiliateId,
          campaignId: config.campaignId,
          affiliateCodeId: config.affiliateCodeId,
          whatsappNumber: config.whatsappNumber,
          appendAffiliateCode: config.appendAffiliateCode,
          identificationTemplate: config.identificationTemplate,
        });
      } else {
        await editarLink(editingRow.link.id, { name, url: editUrl.trim() });
      }
      setEditingRow(null);
      setLinkActionFeedback("Alterações salvas.");
      await reloadAffiliateLinkData();
    } catch (error) {
      setEditError(getApiErrorMessage(error, "Não foi possível salvar as alterações do link."));
    } finally {
      setSavingLink(false);
    }
  }

  async function deleteLink(row: RankedLink) {
    const confirmed = window.confirm(`Apagar o link “${row.link.name || row.link.shortCode}”? Os dados de cliques e conversões associados também serão removidos.`);
    if (!confirmed) return;
    setBusyLinkId(row.link.id);
    setLinkActionFeedback("");
    try {
      const configs = whatsappLinkConfigs.filter((item) => item.link.id === row.link.id);
      for (const config of configs) await apagarLinkWhatsApp(config.id);
      await apagarLink(row.link.id);
      if (selectedLinkId === row.link.id) {
        setSelectedLinkId(null);
        const params = new URLSearchParams(searchParams.toString());
        params.delete("linkId");
        router.replace(`/links-campanhas/relatorios/link?${params.toString()}`, { scroll: false });
      }
      setLinkActionFeedback("Link apagado.");
      await reloadAffiliateLinkData();
    } catch (error) {
      setLinkActionFeedback(getApiErrorMessage(error, "Não foi possível apagar o link."));
    } finally {
      setBusyLinkId(null);
    }
  }

  function refreshAffiliateLinks() {
    setRefreshingLinks(true);
    onRefresh();
    window.setTimeout(() => setRefreshingLinks(false), 700);
  }

  return (
    <div id="individual-link-report" className={styles.affiliateIndividualPage}>
      <nav className={styles.breadcrumb} aria-label="Navegação estrutural">
        <Link href="/links-campanhas/relatorios">Relatórios</Link>
        <FiChevronRight aria-hidden="true" />
        <span aria-current="page">Perfil do afiliado</span>
      </nav>
      <header
        id="individual-link-report-header"
        className={styles.affiliateIndividualHero}
      >
        <div>
          <h1>Relatório de Link Individual</h1>
          <p>
            Análise em detalhe do desempenho de um link específico de
            divulgação.
          </p>
        </div>
        <AffiliatePicker
          affiliates={affiliates}
          activeAffiliateId={activeAffiliateId}
          onSelect={selectAffiliate}
        />
      </header>

      <div className={styles.affiliateReportLayout}>
        <div className={styles.affiliateProfileColumn}>
          <AffiliateProfilePanel
            affiliate={activeAffiliate}
            canEditCommercial={["ADMIN", "MANAGER"].includes(currentUserRole)}
            automaticRating={automaticRating}
          />
        </div>
        <div className={styles.individualReport}>
          <section
            id="individual-link-controls"
            className={styles.individualLinkControls}
            aria-label="Controles do relatório"
          >
            <label className={styles.field}>
              Link selecionado
              <select
                value={selectedLinkId === null ? "all" : String(selectedLinkId)}
                onChange={(event) => {
                  if (event.target.value === "all") {
                    setSelectedLinkId(null);
                    const params = new URLSearchParams(searchParams.toString());
                    params.delete("linkId");
                    router.push(`/links-campanhas/relatorios/link?${params.toString()}`, { scroll: false });
                    return;
                  }
                  const next = rows.find(
                    (row) => String(row.link.id) === event.target.value,
                  );
                  if (next) selectRow(next);
                }}
                disabled={!rows.length}
              >
                {rows.length ? (
                  <>
                    <option value="all">Todos os links</option>
                    {rows.map((row) => (
                      <option key={row.link.id} value={row.link.id}>
                        {row.link.name || row.link.shortCode} · {row.campaign.name}
                      </option>
                    ))}
                  </>
                ) : (
                  <option value="">Este afiliado ainda não tem links</option>
                )}
              </select>
            </label>
            <div className={`${styles.field} ${styles.periodField}`}>
              <span>Período</span>
              <div className={styles.periodSelectControl} ref={calendarControlRef}>
                <select
                  aria-label="Período do relatório"
                  value={period}
                  onChange={(event) => {
                    const nextPeriod = event.target.value as Period;
                    setPeriod(nextPeriod);
                    setCalendarOpen(false);
                  }}
                >
                  <option value="today">Hoje</option>
                  <option value="all">Desde o início</option>
                  <option value="7">Últimos 7 dias</option>
                  <option value="30">Últimos 30 dias</option>
                  <option value="custom">Personalizado</option>
                </select>
                {period === "custom" && (
                  <button
                    id="individual-link-calendar-trigger"
                    type="button"
                    className={styles.calendarTrigger}
                    aria-label="Escolher data inicial e final"
                    title="Escolher data inicial e final"
                    aria-expanded={calendarOpen}
                    aria-controls="individual-link-date-range-picker"
                    onClick={() => {
                      if (!calendarOpen) {
                        const visibleDate = from ? new Date(`${from}T12:00:00`) : new Date();
                        setCalendarMonth(visibleDate);
                      }
                      setCalendarOpen((isOpen) => !isOpen);
                    }}
                  >
                    <FiCalendar aria-hidden="true" />
                  </button>
                )}
                {calendarOpen && period === "custom" && (
                  <DateRangePicker
                    month={calendarMonth}
                    startDate={from}
                    endDate={to}
                    onMonthChange={setCalendarMonth}
                    onSelectDate={(date) => {
                      if (!from || to) {
                        setFrom(date);
                        setTo("");
                        return;
                      }
                      if (date < from) {
                        setFrom(date);
                        setTo(from);
                      } else {
                        setTo(date);
                      }
                      setCalendarOpen(false);
                    }}
                    onClear={() => {
                      setFrom("");
                      setTo("");
                    }}
                  />
                )}
              </div>
              {period === "custom" && from && to && (
                <span className={styles.dateRangeSummary}>
                  {formatRangeDate(from)} – {formatRangeDate(to)}
                </span>
              )}
            </div>
          </section>
          {selected ? (
            <AffiliateDetail
              row={selected}
              boundsLabel={bounds.label}
              bounds={bounds}
            />
          ) : (
            <EmptyState
              text={
                activeAffiliate
                  ? "Este afiliado ainda não tem links para exibir. Cadastre ou atribua um link para acompanhar o desempenho."
                  : "Nenhum afiliado encontrado."
              }
            />
          )}
        </div>
      </div>
      {selected && (
        <div id="individual-link-links-row" className={styles.affiliateLinksRow}>
          {selectedLinkId !== null ? (
            <LinkDestinationPreview
              link={selected.link}
              whatsappConfig={whatsappLinkConfigs.find((item) => item.link.id === selected.link.id)}
              copied={copiedLinkId === selected.link.id}
              busy={busyLinkId === selected.link.id}
              onCopy={() => void copyLink(selected)}
              onEdit={() => openEditLink(selected)}
              onDelete={() => void deleteLink(selected)}
            />
          ) : (
            <div className={styles.affiliateLinksPreviewSpacer} aria-hidden="true" />
          )}
          <ReportSection
            title="Links do afiliado"
            description="Clique em uma linha para detalhar o link."
            actions={(
              <div className={styles.affiliateLinkActions}>
                <button type="button" className={styles.copyReportLinkButton} onClick={refreshAffiliateLinks}>
                  <FiRefreshCw aria-hidden="true" className={refreshingLinks ? styles.refreshingIcon : undefined} />
                  Atualizar links
                </button>
                <button type="button" className={styles.copyReportLinkButton} onClick={() => void copySelectedLink()} disabled={selected.link.id <= 0 || (!selected.link.promoLink && !selected.link.whatsappLink)}>
                  <FiCopy aria-hidden="true" />
                  {copied ? "Link copiado" : "Copiar link"}
                </button>
              </div>
            )}
          >
            <AffiliateLinksTable
              rows={affiliateLinks}
              selectedLinkId={selected.link.id || null}
              onSelect={selectRow}
              copiedLinkId={copiedLinkId}
              busyLinkId={busyLinkId}
              onCopy={(row) => void copyLink(row)}
              onEdit={openEditLink}
              onDelete={(row) => void deleteLink(row)}
            />
            <p className={styles.linkActionStatus} role="status" aria-live="polite">{linkActionFeedback}</p>
          </ReportSection>
        </div>
      )}
      {editingRow && (
        <div className={styles.linkEditorBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingLink) setEditingRow(null); }}>
          <section className={styles.linkEditorDialog} role="dialog" aria-modal="true" aria-labelledby="affiliate-link-editor-title">
            <header>
              <h2 id="affiliate-link-editor-title">Editar link</h2>
              <button type="button" aria-label="Fechar edição" onClick={() => setEditingRow(null)} disabled={savingLink}>×</button>
            </header>
            <label>Nome do link<input value={editName} onChange={(event) => setEditName(event.target.value)} maxLength={120} autoFocus /></label>
            {editingRow.link.linkType === "whatsapp" || whatsappLinkConfigs.some((item) => item.link.id === editingRow.link.id) ? (
              <label>Mensagem do WhatsApp<textarea value={editMessage} onChange={(event) => setEditMessage(event.target.value)} maxLength={1000} rows={6} /></label>
            ) : (
              <label>Endereço de destino<input type="url" value={editUrl} onChange={(event) => setEditUrl(event.target.value)} /></label>
            )}
            {editError && <p className={styles.linkEditorError} role="alert">{editError}</p>}
            <footer>
              <button type="button" onClick={() => setEditingRow(null)} disabled={savingLink}>Cancelar</button>
              <button type="button" onClick={() => void saveEditedLink()} disabled={savingLink}>{savingLink ? "Salvando…" : "Salvar alterações"}</button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}

function DateRangePicker({
  month,
  startDate,
  endDate,
  onMonthChange,
  onSelectDate,
  onClear,
}: {
  month: Date;
  startDate: string;
  endDate: string;
  onMonthChange: (month: Date) => void;
  onSelectDate: (date: string) => void;
  onClear: () => void;
}) {
  const cells = buildCalendarCells(month);
  const monthLabel = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(month);

  return (
    <section
      id="individual-link-date-range-picker"
      className={styles.dateRangePicker}
      role="dialog"
      aria-label="Selecionar intervalo de datas"
    >
      <header className={styles.datePickerHeader}>
        <button
          type="button"
          onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
          aria-label="Mês anterior"
        >
          <FiChevronRight aria-hidden="true" />
        </button>
        <strong>{monthLabel}</strong>
        <button
          type="button"
          onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
          aria-label="Próximo mês"
        >
          <FiChevronRight aria-hidden="true" />
        </button>
      </header>
      <div className={styles.datePickerRange} aria-live="polite">
        <span>Início <b>{startDate ? formatRangeDate(startDate) : "Selecione"}</b></span>
        <span>Final <b>{endDate ? formatRangeDate(endDate) : "Selecione"}</b></span>
      </div>
      <div className={styles.datePickerCalendar}>
        {["Do", "Se", "Te", "Qa", "Qi", "Se", "Sa"].map((weekday, index) => (
          <span key={`weekday-${index}`} aria-hidden="true">{weekday}</span>
        ))}
        {cells.map((date, index) => {
          if (!date) return <span key={`empty-${index}`} aria-hidden="true" />;
          const isSelected = date === startDate || date === endDate;
          const isInRange = Boolean(startDate && endDate && date > startDate && date < endDate);
          return (
            <button
              key={date}
              type="button"
              className={isInRange ? styles.datePickerInRange : ""}
              aria-pressed={isSelected}
              aria-label={formatRangeDate(date)}
              onClick={() => onSelectDate(date)}
            >
              {Number(date.slice(-2))}
            </button>
          );
        })}
      </div>
      <footer className={styles.datePickerFooter}>
        <span>Selecione a data inicial e depois a final.</span>
        <button type="button" onClick={onClear}>Limpar</button>
      </footer>
    </section>
  );
}

function AffiliatePicker({
  affiliates,
  activeAffiliateId,
  onSelect,
}: {
  affiliates: Affiliate[];
  activeAffiliateId: number | null;
  onSelect: (id: number) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const active = affiliates.find(
    (affiliate) => affiliate.id === activeAffiliateId,
  );
  const visibleAffiliates = active
    ? [
        active,
        ...affiliates.filter((affiliate) => affiliate.id !== active.id),
      ].slice(0, 5)
    : affiliates.slice(0, 5);
  const matchingAffiliates = affiliates.filter((affiliate) =>
    affiliate.name
      .toLocaleLowerCase("pt-BR")
      .includes(query.trim().toLocaleLowerCase("pt-BR")),
  );
  return (
    <section
      id="individual-link-affiliate-picker"
      className={styles.affiliatePicker}
      aria-label="Selecionar afiliado"
    >
      <div
        className={styles.affiliatePickerFaces}
        aria-label="Selecionar afiliado"
      >
        {visibleAffiliates.map((affiliate) => (
          <button
            type="button"
            key={affiliate.id}
            className={
              affiliate.id === activeAffiliateId
                ? styles.affiliatePickerActive
                : ""
            }
            onClick={() => onSelect(affiliate.id)}
            aria-pressed={affiliate.id === activeAffiliateId}
            title={affiliate.name}
            aria-label={`Selecionar ${affiliate.name}`}
          >
            <AffiliateAvatar
              name={affiliate.name}
              photoUrl={affiliate.photoUrl}
            />
          </button>
        ))}
      </div>
      <div className={styles.affiliatePickerMenu}>
        <button
          type="button"
          className={styles.changeAffiliateButton}
          onClick={() => setIsOpen((current) => !current)}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
        >
          <FiChevronRight aria-hidden="true" />
        </button>
        {isOpen && (
          <div className={styles.affiliatePickerDropdown}>
            <label>
              <FiSearch aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar afiliado"
                aria-label="Buscar afiliado pelo nome"
              />
            </label>
            <div role="listbox" aria-label="Todos os afiliados">
              {matchingAffiliates.map((affiliate) => (
                <button
                  type="button"
                  role="option"
                  aria-selected={affiliate.id === activeAffiliateId}
                  key={affiliate.id}
                  onClick={() => {
                    onSelect(affiliate.id);
                    setIsOpen(false);
                    setQuery("");
                  }}
                >
                  <AffiliateAvatar
                    name={affiliate.name}
                    photoUrl={affiliate.photoUrl}
                  />
                  <span>{affiliate.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function buildAffiliateStatsRows(
  stats: AffiliateStats | null,
  affiliate: Affiliate | null,
  bounds: ReturnType<typeof periodBounds>,
  campaignRows: RankedLink[],
) {
  if (!stats || !affiliate) return [];
  const existingIds = new Set(campaignRows.map((row) => row.link.id));
  return stats.links
    .filter((item) => !existingIds.has(item.id))
    .map((item) => {
      const conversions: CampaignConversionEvent[] = (item.conversionEvents || []).map((event) => {
        const converted = [event.type, event.source, event.product].some((value) =>
          String(value || "").toLowerCase().includes("sgp"),
        );
        const status = converted
          ? "CONVERTED"
          : event.visitorName || event.visitorPhone
            ? "LEAD_IDENTIFIED"
            : event.attendanceId
              ? "ATTENDANCE_STARTED"
              : "WHATSAPP_STARTED";
        return {
          id: event.id,
          customerName: event.visitorName || "Cliente identificado",
          customerPhone: event.visitorPhone,
          customerDocument: event.visitorDocument,
          city: event.visitorCity,
          plan: event.product,
          seller: null,
          attendanceId: event.attendanceId || null,
          sgpCustomerId: null,
          convertedAt: event.convertedAt,
          sgpConvertedAt: null,
          firstClickAt: null,
          whatsappStartedAt: event.convertedAt,
          attendanceStartedAt: event.attendanceId ? event.convertedAt : null,
          leadCreatedAt: status === "LEAD_IDENTIFIED" ? event.convertedAt : null,
          lastAttendanceAt: event.convertedAt,
          status,
          statusName: status,
          stageName: null,
          convertedInSgp: converted,
          sgpStatus: converted ? "CONVERTED" : "NOT_VERIFIED",
          attributionStatus: "TRACKED",
          source: event.source,
          history: [],
        };
      });
      const clickEvents: CampaignClickEvent[] = (item.clickEvents || []).map((event) => ({
        id: event.id,
        clickedAt: event.clickedAt,
        city: event.city,
        source: event.source,
      }));
      const link: CampaignLink = {
        id: item.id,
        createdAt: item.latestClickAt || conversions[0]?.convertedAt || new Date().toISOString(),
        name: item.name,
        displayName: item.name,
        originalUrl: item.originalUrl,
        shortCode: item.shortCode,
        promoLink: item.promoLink,
        clicks: item.clicks,
        clickEvents,
        conversions: item.conversions,
        conversionEvents: conversions,
        whatsappLink: item.whatsappLink,
        linkType: item.linkType,
        affiliate: {
          id: affiliate.id,
          name: affiliate.name,
          email: affiliate.email,
          city: affiliate.city,
          photoUrl: affiliate.photoUrl,
        },
      };
      const campaign: Campaign = {
        id: -item.id,
        name: item.campaignName || (item.linkType === "whatsapp" ? "WhatsApp individual" : "Link individual"),
        destinationUrl: item.originalUrl,
        createdAt: link.createdAt,
        totalLinks: 1,
        totalAffiliates: 1,
        totalClicks: item.clicks,
        totalConversions: item.conversions,
        topAffiliate: { id: affiliate.id, name: affiliate.name, email: affiliate.email, city: affiliate.city },
        topLink: link,
        links: [link],
      };
      return buildRankedLink(link, campaign, bounds);
    });
}

function LinkDestinationPreview({
  link,
  whatsappConfig,
  copied,
  busy,
  onCopy,
  onEdit,
  onDelete,
}: {
  link: CampaignLink;
  whatsappConfig?: WhatsAppLinkItem;
  copied: boolean;
  busy: boolean;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const isWhatsApp = link.linkType === "whatsapp" || Boolean(whatsappConfig);
  const whatsappDetails = isWhatsApp ? parseWhatsAppDestination(link, whatsappConfig) : null;
  let destinationUrl = "";
  try {
    const parsedUrl = new URL(link.originalUrl);
    if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
      destinationUrl = parsedUrl.toString();
    }
  } catch {
    destinationUrl = "";
  }

  return (
    <aside
      id="individual-link-destination-preview"
      className={`${styles.affiliateProfilePanel} ${styles.linkDestinationPreview}`}
      aria-label="Prévia do destino do link"
    >
      <header className={styles.linkPreviewHeader}>
        <div>
          <span>Prévia do destino</span>
          <h2>{link.name || link.shortCode}</h2>
        </div>
        <div className={styles.linkPreviewActions}>
          <button type="button" onClick={onCopy} disabled={!link.promoLink && !link.whatsappLink} aria-label={copied ? "Link copiado" : "Copiar link"} title={copied ? "Link copiado" : "Copiar link"}><FiCopy aria-hidden="true" /></button>
          <button type="button" onClick={onEdit} aria-label="Editar link" title="Editar link"><FiEdit2 aria-hidden="true" /></button>
          <button type="button" onClick={onDelete} disabled={busy} aria-label="Apagar link" title="Apagar link"><FiTrash2 aria-hidden="true" /></button>
          {destinationUrl && (
            <a href={destinationUrl} target="_blank" rel="noreferrer" aria-label="Abrir destino em nova aba" title="Abrir destino em nova aba">
              <FiExternalLink aria-hidden="true" />
            </a>
          )}
        </div>
      </header>
      {isWhatsApp ? (
        <>
          <p className={styles.linkPreviewAddress}>{whatsappDetails?.url || "Conversa do WhatsApp"}</p>
          <div id="individual-link-whatsapp-preview" className={styles.whatsappDestinationPreview} data-component="whatsapp-conversation-preview">
            <div className={styles.whatsappChatWindow}>
              <header className={styles.whatsappChatHeader}>
                <span className={styles.whatsappChatAvatar} aria-hidden="true">N</span>
                <span className={styles.whatsappChatContact}><strong>Netbox WhatsApp</strong><small>online</small></span>
              </header>
              <div className={styles.whatsappChatMessages} aria-label="Simulação da conversa no WhatsApp">
                <div className={styles.whatsappMessageBubble}>
                  {whatsappDetails?.message || "A mensagem configurada será carregada ao abrir este link no WhatsApp."}
                  <small>agora <span aria-label="Enviada e entregue">✓✓</span></small>
                </div>
              </div>
            </div>
            {whatsappDetails?.phone && <p className={styles.whatsappPreviewPhone}>Conversa com <strong>{whatsappDetails.phone}</strong></p>}
            <a href={whatsappDetails?.url || link.whatsappLink || link.promoLink} target="_blank" rel="noreferrer">Abrir conversa no WhatsApp <FiExternalLink aria-hidden="true" /></a>
          </div>
        </>
      ) : destinationUrl ? (
        <>
          <p className={styles.linkPreviewAddress}>{destinationUrl}</p>
          <iframe
            className={styles.linkPreviewFrame}
            src={destinationUrl}
            title={`Prévia do destino do link ${link.name || link.shortCode}`}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          <p className={styles.linkPreviewNote}>
            Alguns sites bloqueiam a exibição dentro de outra página. Se a prévia não carregar, abra o destino em uma nova aba.
          </p>
        </>
      ) : (
        <p className={styles.linkPreviewUnavailable}>
          Este link não possui um endereço HTTP ou HTTPS válido para exibir a prévia.
        </p>
      )}
    </aside>
  );
}

function parseWhatsAppDestination(link: CampaignLink, config?: WhatsAppLinkItem) {
  if (config) {
    const digits = config.whatsappNumber.replace(/\D/g, "");
    return {
      url: config.whatsappUrl,
      phone: digits ? `+${digits}` : "",
      message: config.finalMessage || config.originalMessage || "",
    };
  }
  const candidates = [link.originalUrl, link.whatsappLink, link.promoLink];
  for (const candidate of candidates) {
    try {
      const url = new URL(candidate);
      const phone = url.searchParams.get("phone") || url.pathname.match(/(?:wa\.me|send)\/(\+?\d+)/i)?.[1] || "";
      const message = url.searchParams.get("text") || url.searchParams.get("message") || "";
      if (/whatsapp|wa\.me/i.test(url.hostname) || message || phone) {
        return { url: url.toString(), phone: phone ? `+${phone.replace(/\D/g, "")}` : "", message: decodeURIComponentSafe(message.replace(/\+/g, " ")) };
      }
    } catch {
      continue;
    }
  }
  return { url: link.whatsappLink || link.promoLink || "", phone: "", message: "" };
}

function decodeURIComponentSafe(value: string) {
  try { return decodeURIComponent(value); } catch { return value; }
}

function AffiliateProfilePanel({
  affiliate,
  canEditCommercial,
  automaticRating,
}: {
  affiliate: Affiliate | null;
  canEditCommercial: boolean;
  automaticRating: number | null;
}) {
  if (!affiliate)
    return (
      <aside
        id="individual-link-affiliate-profile"
        className={styles.affiliateProfilePanel}
      >
        <EmptyState text="Selecione um afiliado para ver os dados do perfil." />
      </aside>
    );
  const instagram = affiliate.socialNetworks?.find(
    (social) => social.platform === "Instagram",
  );
  const digits = affiliate.phone?.replace(/\D/g, "") || "";
  const waNumber = digits.startsWith("55")
    ? digits
    : digits
      ? `55${digits}`
      : "";
  const whatsappHref = waNumber ? `https://wa.me/${waNumber}` : "";
  const cover = affiliate.coverUrl || "/affiliate-cover-cerrado.png";
  const money = !canEditCommercial
    ? "Restrito"
    : affiliate.contractValue == null
      ? "Não informado"
      : new Intl.NumberFormat("pt-BR", {
          style: "currency",
          currency: "BRL",
        }).format(affiliate.contractValue);
  const ratingValue = affiliate.ratingMode === "AUTO" ? automaticRating ?? affiliate.rating : affiliate.rating;
  const rating = !canEditCommercial
    ? "Restrito"
    : ratingValue == null
      ? "Não informado"
      : `${ratingValue.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} / 5`;
  return (
    <aside
      id="individual-link-affiliate-profile"
      className={styles.affiliateProfilePanel}
    >
      <div
        className={styles.affiliateProfileCover}
        style={{
          backgroundImage: `linear-gradient(180deg,transparent 55%,#fff 100%),url("${cover}")`,
        }}
      />
      <div className={styles.affiliateProfileIdentity}>
        <AffiliateAvatar
          name={affiliate.name}
          photoUrl={affiliate.photoUrl}
          large
        />
        <h2>{affiliate.name}</h2>
        {instagram?.username && (
          <span>@{instagram.username.replace(/^@/, "")}</span>
        )}
      </div>
      <div className={styles.affiliateProfileCommercial}>
        <article>
          <FiDollarSign aria-hidden="true" />
          <span>
            {canEditCommercial && affiliate.contractValue == null
              ? money
              : money}
          </span>
          <small>Valor do contrato</small>
        </article>
        <article>
          <FiStar aria-hidden="true" />
          <span>{rating}</span>
          <small>Nota do afiliado</small>
          {canEditCommercial && (
            <Link
              href={`/afiliado/editar?affiliateId=${affiliate.id}#affiliate-rating`}
              aria-label="Editar nota do afiliado"
              title="Editar nota do afiliado"
            >
              <FiEdit2 />
            </Link>
          )}
        </article>
      </div>
      <section className={styles.affiliateProfileContact}>
        <div>
          <FaWhatsapp aria-hidden="true" />
          <span>
            <b>Telefone / WhatsApp</b>
            <strong>
              {affiliate.phone
                ? formatAffiliatePhone(affiliate.phone)
                : "Não cadastrado"}
            </strong>
          </span>
        </div>
        {whatsappHref && (
          <a href={whatsappHref} target="_blank" rel="noreferrer">
            <FaWhatsapp aria-hidden="true" /> Conversar
          </a>
        )}
      </section>
      <section className={styles.affiliateProfileSocials}>
        <h3>Redes sociais</h3>
        {affiliate.socialNetworks
          ?.filter((social) => social.profileUrl || social.username)
          .map((social, index) => {
            const socialIcon = SOCIAL_ICONS[social.platform as keyof typeof SOCIAL_ICONS];
            const SocialIcon = socialIcon?.Icon;
            return (
              <div key={`${social.platform}-${index}`}>
                <span className={styles.socialPlatformIdentity}>
                  {SocialIcon ? (
                    <SocialIcon className={styles[socialIcon.className]} aria-hidden="true" />
                  ) : (
                    <FiGlobe aria-hidden="true" />
                  )}
                </span>
                <b>
                  {social.username
                    ? social.username.startsWith("@")
                      ? social.username
                      : `@${social.username}`
                    : social.platform}
                </b>
                {social.profileUrl ? (
                  <a href={social.profileUrl} target="_blank" rel="noreferrer">
                    Abrir perfil <FiExternalLink aria-hidden="true" />
                  </a>
                ) : (
                  <small>Link não cadastrado</small>
                )}
              </div>
            );
          })}
        {!affiliate.socialNetworks?.some(
          (social) => social.profileUrl || social.username,
        ) && <p>Nenhuma rede social cadastrada.</p>}
      </section>
      {affiliate.coverCredit && (
        <p className={styles.coverCredit}>
          {affiliate.coverSourceUrl ? <a href={affiliate.coverSourceUrl} target="_blank" rel="noreferrer">{affiliate.coverCredit}</a> : affiliate.coverCredit}
        </p>
      )}
      {canEditCommercial && affiliate.contractNotes && (
        <section id="affiliate-contract-notes-report" className={styles.contractNotesPanel} aria-label="Observações internas do contrato">
          <h3><FiFileText aria-hidden="true" /> Observações do contrato</h3>
          <p>{affiliate.contractNotes}</p>
        </section>
      )}
    </aside>
  );
}

function formatAffiliatePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("55") ? digits.slice(2) : digits;
  if (local.length === 11)
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10)
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return phone;
}

function buildCalendarCells(month: Date) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const leadingBlanks: null[] = Array.from({ length: firstWeekday }, () => null);
  const dates = Array.from({ length: daysInMonth }, (_, index) => {
    const day = String(index + 1).padStart(2, "0");
    return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${day}`;
  });
  return [...leadingBlanks, ...dates];
}

function formatRangeDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(
    new Date(`${value}T12:00:00`),
  );
}

function AffiliateDetail({
  row,
  boundsLabel,
  bounds,
}: {
  row: RankedLink;
  boundsLabel: string;
  bounds: ReturnType<typeof periodBounds>;
}) {
  return (
    <>
      <div className={styles.individualKpiGrid}>
        <ReportKpiCard
          label="Cliques"
          value={row.clicks}
          icon={FiMousePointer}
        />
        <ReportKpiCard
          label="Cliques únicos"
          value="—"
          hint="Aguardando API"
          icon={FiUsers}
        />
        <ReportKpiCard
          label="Atendimentos"
          value={row.attendances}
          icon={FaWhatsapp}
        />
        <ReportKpiCard label="Leads" value={row.leads} icon={FiUser} />
        <ReportKpiCard
          label="Conversões"
          value={row.conversions}
          icon={FiCheck}
        />
        <ReportKpiCard
          label="Taxa de conversão"
          value={formatPercent(row.rate)}
          hint="Conversões / atendimentos"
          icon={FiTarget}
        />
      </div>
      <ReportSection
        title="Tendência de cliques por dia"
        description={`Filtros aplicados: ${boundsLabel}`}
      >
        <Timeline rows={buildLinkTimeline(row.link.clickEvents, bounds, row.link.createdAt)} />
      </ReportSection>
      <ConversionFunnel row={row} />
    </>
  );
}

function buildLinkTimeline(
  events: CampaignClickEvent[],
  bounds?: ReturnType<typeof periodBounds>,
  linkCreatedAt?: string,
) {
  const daily = new Map<string, number>();
  events
    .filter(
      (event) =>
        !bounds ||
        (new Date(event.clickedAt).getTime() >= (bounds.start || 0) &&
          new Date(event.clickedAt).getTime() <= bounds.end),
    )
    .forEach((event) =>
      daily.set(
        event.clickedAt.slice(0, 10),
        (daily.get(event.clickedAt.slice(0, 10)) || 0) + 1,
      ),
    );
  const today = new Date();
  const endDate = bounds ? new Date(bounds.end) : today;
  const firstEvent = events.reduce<Date | null>((earliest, event) => {
    const date = new Date(event.clickedAt);
    return !earliest || date < earliest ? date : earliest;
  }, null);
  const startDate = bounds?.start
    ? new Date(bounds.start)
    : linkCreatedAt
      ? new Date(linkCreatedAt)
      : firstEvent || new Date(endDate);
  if (!bounds?.start && !linkCreatedAt && !firstEvent) startDate.setDate(endDate.getDate() - 89);
  for (
    const day = new Date(startDate);
    day <= endDate;
    day.setDate(day.getDate() + 1)
  ) {
    const key = day.toISOString().slice(0, 10);
    if (!daily.has(key)) daily.set(key, 0);
  }
  return [...daily.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .slice(bounds?.label === "Desde o início" ? 0 : -90)
    .map(([date, clicks]) => ({
      date,
      clicks,
      uniqueClicks: 0,
      conversions: 0,
    }));
}

function AffiliateLinksTable({
  rows,
  selectedLinkId,
  onSelect,
  copiedLinkId,
  busyLinkId,
  onCopy,
  onEdit,
  onDelete,
}: {
  rows: RankedLink[];
  selectedLinkId: number | null;
  onSelect: (row: RankedLink) => void;
  copiedLinkId: number | null;
  busyLinkId: number | null;
  onCopy: (row: RankedLink) => void;
  onEdit: (row: RankedLink) => void;
  onDelete: (row: RankedLink) => void;
}) {
  return (
    <div className={styles.tableWrap}>
      <table
        id="individual-link-affiliate-links-table"
        className={`${styles.table} ${styles.clickableTable}`}
      >
        <thead>
          <tr>
            <th>Link</th>
            <th>Campanha</th>
            <th>Cliques</th>
            <th>Atendimentos</th>
            <th>Conversões</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr
              key={`${item.campaign.id}-${item.link.id}`}
              className={
                item.link.id === selectedLinkId ? styles.selectedTableRow : ""
              }
              onClick={() => onSelect(item)}
              tabIndex={0}
              onKeyDown={(event) => {
                if ((event.key === "Enter" || event.key === " ") && event.target === event.currentTarget) onSelect(item);
              }}
            >
              <td>
                <span className={styles.linkTableIdentity} data-component="affiliate-link-identity">
                  <LinkTypeBadge type={item.link.linkType} />
                  <span
                    className={styles.tableLinkName}
                    title={item.link.name || item.link.shortCode}
                  >
                    {item.link.name || item.link.shortCode}
                  </span>
                </span>
              </td>
              <td>{item.campaign.name}</td>
              <td>{item.clicks}</td>
              <td>{item.attendances}</td>
              <td>{item.conversions}</td>
              <td>
                <div className={styles.linkRowActions} onClick={(event) => event.stopPropagation()}>
                  <button type="button" className={styles.linkRowActionButton} onClick={() => onCopy(item)} disabled={!item.link.promoLink && !item.link.whatsappLink} aria-label={copiedLinkId === item.link.id ? "Link copiado" : "Copiar link"} title={copiedLinkId === item.link.id ? "Link copiado" : "Copiar link"}><FiCopy aria-hidden="true" /></button>
                  <button type="button" className={styles.linkRowActionButton} onClick={() => onEdit(item)} aria-label="Editar link" title="Editar link"><FiEdit2 aria-hidden="true" /></button>
                  <button type="button" className={`${styles.linkRowActionButton} ${styles.linkRowActionDelete}`} onClick={() => onDelete(item)} disabled={busyLinkId === item.link.id} aria-label="Apagar link" title="Apagar link"><FiTrash2 aria-hidden="true" /></button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LinkTypeBadge({ type }: { type: CampaignLink["linkType"] }) {
  const meta =
    type === "whatsapp"
      ? { label: "WhatsApp", Icon: FaWhatsapp }
      : type === "campaign"
        ? { label: "Campanha", Icon: BsMegaphoneFill }
        : type === "official"
          ? { label: "Site oficial Netbox", Icon: FiGlobe }
          : { label: "Individual", Icon: FiLink };
  const Icon = meta.Icon;
  return (
    <span
      className={`${styles.linkTypeBadge} ${styles[`linkTypeBadge${type.charAt(0).toUpperCase()}${type.slice(1)}`]}`}
      title={meta.label}
      aria-label={meta.label}
    >
      <Icon aria-hidden="true" />
    </span>
  );
}

function ConversionFunnel({ row }: { row: RankedLink }) {
  const stages = [
    { label: "Cliques", value: row.clicks, icon: FiMousePointer },
    { label: "WhatsApp", value: row.attendances, icon: FaWhatsapp },
    { label: "Leads", value: row.leads, icon: FiUsers },
    { label: "Conversões", value: row.conversions, icon: FiCheck },
  ];
  return (
    <ReportSection
      title="Funil de conversão"
      description="Progressão do link selecionado no período."
    >
      <div className={styles.conversionFunnel}>
        {stages.map((stage, index) => {
          const Icon = stage.icon;
          const previous = index ? stages[index - 1].value : 0;
          return (
            <div className={styles.funnelStage} key={stage.label}>
              <div>
                <Icon aria-hidden="true" />
                <span>{stage.label}</span>
                <strong>{stage.value}</strong>
              </div>
              {index < stages.length - 1 && (
                <span className={styles.funnelArrow}>
                  <FiChevronRight />
                  <small>
                    {previous
                      ? formatPercent(
                          (stages[index + 1].value / previous) * 100,
                        )
                      : "0%"}
                  </small>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </ReportSection>
  );
}

function AffiliateAvatar({
  name,
  photoUrl,
  large = false,
}: {
  name: string;
  photoUrl?: string | null;
  large?: boolean;
}) {
  return (
    <Avatar
      name={name}
      photoUrl={photoUrl}
      alt={`Foto de ${name}`}
      className={`${styles.reportAvatar} ${large ? styles.reportAvatarLarge : ""}`}
    />
  );
}
function buildRankedLink(
  link: CampaignLink,
  campaign: Campaign,
  bounds: ReturnType<typeof periodBounds>,
): RankedLink {
  const clicks = link.clickEvents.filter((event) =>
    inBounds(event.clickedAt, bounds),
  );
  const events = link.conversionEvents.filter((event) =>
    inBounds(event.convertedAt, bounds),
  );
  const attendances = events.filter(
    (event) => event.whatsappStartedAt || event.attendanceStartedAt,
  ).length;
  const leads = events.filter(
    (event) =>
      event.leadCreatedAt || event.customerPhone || event.customerDocument,
  ).length;
  const conversions = events.filter(
    (event) => event.convertedInSgp || event.status === "CONVERTED",
  ).length;
  return {
    link: { ...link, name: linkDisplayName(link) },
    campaign,
    clicks: clicks.length,
    events,
    attendances,
    leads,
    conversions,
    rate: attendances ? (conversions / attendances) * 100 : 0,
  };
}
function aggregateAffiliateRows(rows: RankedLink[]): RankedLink | null {
  if (!rows.length) return null;
  const first = rows[0];
  const clickEvents = rows.flatMap((row) => row.link.clickEvents);
  const conversionEvents = rows.flatMap((row) => row.events);
  const createdAt = rows
    .map((row) => row.link.createdAt)
    .filter(Boolean)
    .sort((left, right) => left.localeCompare(right))[0] || first.link.createdAt;
  const attendances = rows.reduce((total, row) => total + row.attendances, 0);
  const conversions = rows.reduce((total, row) => total + row.conversions, 0);
  return {
    ...first,
    link: {
      ...first.link,
      id: 0,
      name: "Todos os links",
      displayName: "Todos os links",
      shortCode: "",
      createdAt,
      clickEvents,
      conversionEvents,
      whatsappLink: "",
    },
    campaign: { ...first.campaign, name: "Todas as campanhas" },
    clicks: rows.reduce((total, row) => total + row.clicks, 0),
    events: conversionEvents,
    attendances,
    leads: rows.reduce((total, row) => total + row.leads, 0),
    conversions,
    rate: attendances ? (conversions / attendances) * 100 : 0,
  };
}
function linkDisplayName(link: CampaignLink) {
  return link.displayName?.trim() || link.name?.trim() || link.shortCode;
}
function periodBounds(period: Period, from: string, to: string) {
  const end =
    period === "custom" && to ? new Date(`${to}T23:59:59.999`) : new Date();
  let start: Date | null = null;
  if (period === "custom") start = from ? new Date(`${from}T00:00:00`) : null;
  else if (period !== "all") {
    start = new Date();
    start.setHours(0, 0, 0, 0);
    if (period !== "today")
      start.setDate(start.getDate() - (Number(period) - 1));
  }
  return {
    start: start?.getTime() || null,
    end: end.getTime(),
    label:
      period === "today"
        ? "Hoje"
        : period === "all"
          ? "Desde o início"
          : period === "custom"
          ? `${from || "Início"} a ${to || "Hoje"}`
          : `Últimos ${period} dias`,
  };
}
function inBounds(
  value: string | null,
  bounds: ReturnType<typeof periodBounds>,
) {
  if (!value) return false;
  const time = new Date(value).getTime();
  return (!bounds.start || time >= bounds.start) && time <= bounds.end;
}
function formatPercent(value: number) {
  return `${value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}
function readSelectedId(key: string) {
  if (typeof window === "undefined") return null;
  const value = Number(new URLSearchParams(window.location.search).get(key));
  return value > 0 ? value : null;
}
