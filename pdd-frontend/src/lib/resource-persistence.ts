/**
 * Pure resource persistence & hydration helpers so link-only uploads
 * preserve `url`, `description`, and `tags` cleanly across reloads.
 */

export interface ResourceLike {
  id: string;
  title: string;
  subject: string;
  level: string;
  type: "Notes" | "PDF" | "Slides" | "Project";
  description?: string;
  tags?: string[];
  url?: string;
  rating: number;
  downloads: number;
  trending: boolean;
  author: string;
  fileName?: string;
  fileType?: string;
  fileContent?: string;
  userId?: string;
  ai_match_percentage?: number;
  is_ai_curated?: boolean;
}

export function buildResourceInsertPayload(
  resource: ResourceLike,
  opts: { authorName: string; courseTitle?: string; userId: string | null },
) {
  const safeUrl = resource.url?.trim() || null;
  const safeDescription = resource.description?.trim() || null;
  const safeFileContent =
    resource.fileContent ?? (safeUrl ? safeUrl : null);

  return {
    id: resource.id,
    title: resource.title,
    subject: resource.subject,
    level: resource.level,
    type: resource.type,
    rating: resource.rating,
    downloads: resource.downloads,
    trending: resource.trending,
    author: opts.authorName,
    focus_domain: resource.subject,
    course_title: opts.courseTitle ?? null,
    file_name: resource.fileName ?? null,
    file_type: resource.fileType ?? (safeUrl ? "text/uri-list" : null),
    file_content: safeFileContent,
    url: safeUrl,
    description: safeDescription,
    user_id: opts.userId,
  };
}

export function hydrateDBResourceRow(row: any): ResourceLike {
  const rawFileContent = row?.fileContent ?? row?.file_content;
  const rawUrl =
    typeof row?.url === "string" && row.url.trim()
      ? row.url.trim()
      : typeof rawFileContent === "string" && /^https?:\/\//i.test(rawFileContent.trim())
        ? rawFileContent.trim()
        : undefined;

  return {
    id: String(row.id),
    title: String(row.title || ""),
    subject: String(row.subject || "General"),
    level: String(row.level || "Beginner"),
    type: (row.type || "Notes") as ResourceLike["type"],
    description:
      typeof row?.description === "string" && row.description.trim()
        ? row.description
        : undefined,
    tags: Array.isArray(row?.tags) ? row.tags : undefined,
    url: rawUrl,
    rating: typeof row?.rating === "number" ? row.rating : 5.0,
    downloads: typeof row?.downloads === "number" ? row.downloads : 0,
    trending: Boolean(row?.trending),
    author: row?.author || "Community Contributor",
    fileName: row?.fileName || row?.file_name || undefined,
    fileType: row?.fileType || row?.file_type || undefined,
    fileContent: rawFileContent || undefined,
    userId: row?.userId || row?.user_id || undefined,
    ai_match_percentage:
      typeof row?.ai_match_percentage === "number" ? row.ai_match_percentage : 92,
    is_ai_curated: Boolean(row?.is_ai_curated),
  };
}
