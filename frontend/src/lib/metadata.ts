export interface ProjectMetadata {
  title: string;
  category: string;
  description: string;
}

const STORAGE_PREFIX = "grantflow_meta_";

export function saveProjectMetadata(cid: string, meta: ProjectMetadata): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${cid}`, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}

export function getProjectMetadata(
  cid: string,
  projectId: bigint
): ProjectMetadata | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${cid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ProjectMetadata>;
    if (!parsed.title) return null;
    return {
      title: parsed.title,
      category: parsed.category || "Public Goods",
      description: parsed.description || `Project #${projectId.toString()}`,
    };
  } catch {
    return null;
  }
}
