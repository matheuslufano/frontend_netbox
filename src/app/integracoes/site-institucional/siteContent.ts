export type InstitutionalHeroSlide = {
  id: string;
  title: string;
  text: string;
  image: string;
  mobileImage: string;
  imageAlt: string;
  position: string;
  side: "left" | "right";
  videoUrl: string;
};

export type InstitutionalSection = {
  id: string;
  type: "text" | "image" | "video";
  title: string;
  body: string;
  image: string;
  imageAlt: string;
  videoUrl: string;
  enabled: boolean;
};

export type InstitutionalPage = {
  slug: string;
  title: string;
  sections: InstitutionalSection[];
};

export type InstitutionalSiteDraft = {
  maintenanceMode: boolean;
  heroSlides: InstitutionalHeroSlide[];
  pages: InstitutionalPage[];
};

export type InstitutionalSiteState = {
  content: InstitutionalSiteDraft | null;
  revision: number;
  publishedRevision: number | null;
  updatedAt: string | null;
  canManage: boolean;
};

export const institutionalPages = [
  { slug: "home", title: "Página inicial", path: "/" },
  { slug: "sobre", title: "Sobre a Netbox", path: "/sobre" },
  {
    slug: "nossos-servicos",
    title: "Nossos serviços",
    path: "/nossos-servicos",
  },
  {
    slug: "nossa-estrutura",
    title: "Nossa estrutura",
    path: "/nossa-estrutura",
  },
  { slug: "contatos", title: "Contatos", path: "/contatos" },
  { slug: "baixar-app", title: "Baixar aplicativo", path: "/baixar-app" },
  {
    slug: "central-do-cliente",
    title: "Central do cliente",
    path: "/central-do-cliente",
  },
  {
    slug: "em-desenvolvimento",
    title: "Em desenvolvimento",
    path: "/em-desenvolvimento",
  },
  { slug: "site", title: "Página de site", path: "/site" },
] as const;

export const defaultHeroSlides: InstitutionalHeroSlide[] = [
  {
    id: "aplicativo-netbox",
    title: "Aplicativo Netbox",
    text: "Acesse faturas, segunda via, suporte e outros serviços Netbox de onde estiver.",
    image: "/carousel/netbox-app.jpg",
    mobileImage: "/carousel/mobile-v2-app.jpg",
    imageAlt: "Aplicativo Netbox",
    position: "68% center",
    side: "left",
    videoUrl: "",
  },
  {
    id: "internet-residencial",
    title: "Internet Residencial",
    text: "Conexão rápida e estável para estudar, trabalhar, jogar e assistir aos seus conteúdos favoritos.",
    image: "/carousel/netbox-familia.jpg",
    mobileImage: "/carousel/mobile-v2-casa.jpg",
    imageAlt: "Família conectada em casa",
    position: "68% center",
    side: "left",
    videoUrl: "",
  },
  {
    id: "conexao-empresarial",
    title: "Conexão Empresarial",
    text: "Soluções empresariais para sua equipe produzir, atender e crescer sem interrupções.",
    image: "/carousel/netbox-empresas.jpg",
    mobileImage: "/carousel/mobile-v2-empresas.jpg",
    imageAlt: "Conectividade empresarial Netbox",
    position: "69% center",
    side: "left",
    videoUrl: "",
  },
  {
    id: "suporte-regional",
    title: "Suporte regional",
    text: "Atendimento para todo o Tocantins feito por uma equipe que conhece a região.",
    image: "/carousel/netbox-regional.jpg",
    mobileImage: "/carousel/mobile-v2-regional.jpg",
    imageAlt: "Equipe de suporte regional",
    position: "68% center",
    side: "left",
    videoUrl: "",
  },
  {
    id: "instalacao-agendada",
    title: "Instalação Agendada",
    text: "Agendamento prático e uma equipe preparada para deixar tudo funcionando para você.",
    image: "/carousel/netbox-instalacao.jpg",
    mobileImage: "/carousel/mobile-v2-instalacao.jpg",
    imageAlt: "Instalação Netbox",
    position: "70% center",
    side: "left",
    videoUrl: "",
  },
  {
    id: "fibra-optica",
    title: "Conexão de fibra óptica",
    text: "Uma infraestrutura monitorada para entregar estabilidade, segurança e alto desempenho.",
    image: "/carousel/netbox-infraestrutura.jpg",
    mobileImage: "/carousel/mobile-v2-infraestrutura.jpg",
    imageAlt: "Infraestrutura de fibra óptica",
    position: "70% center",
    side: "left",
    videoUrl: "",
  },
];

export const emptyInstitutionalDraft: InstitutionalSiteDraft = {
  maintenanceMode: false,
  heroSlides: defaultHeroSlides,
  pages: institutionalPages.map(({ slug, title }) => ({
    slug,
    title,
    sections: [],
  })),
};
