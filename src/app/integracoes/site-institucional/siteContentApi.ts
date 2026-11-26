import api from "@/lib/api";
import type { InstitutionalSiteDraft, InstitutionalSiteState } from "./siteContent";

export const siteContentApi = {
  read: async (signal?: AbortSignal) =>
    (await api.get<InstitutionalSiteState>("/admin/site/content/institutional", { signal })).data,
  save: async (content: InstitutionalSiteDraft, revision: number) =>
    (await api.put<InstitutionalSiteState>("/admin/site/content/institutional", { content, revision })).data,
  publish: async (revision: number) =>
    (await api.post<{ publishedRevision: number; updatedAt: string }>("/admin/site/content/institutional/publication", { revision })).data,
  uploadImage: async (file: File) => {
    const { data } = await api.post<{ url: string }>("/admin/blog/media", await file.arrayBuffer(), {
      headers: { "Content-Type": file.type },
      maxBodyLength: 8 * 1024 * 1024,
    });
    return data.url;
  },
};
