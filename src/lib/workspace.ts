import prisma from "./prisma";

export const WORKSPACE_HEADER = "x-workspace-id";

const WORKSPACE_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;

export function getWorkspaceIdFromRequest(req: Request): string | null {
  const id = req.headers.get(WORKSPACE_HEADER)?.trim();
  if (!id || !WORKSPACE_ID_RE.test(id)) return null;
  return id;
}

export async function getOrCreateWorkspaceUser(req: Request) {
  const workspaceId = getWorkspaceIdFromRequest(req);
  if (!workspaceId) return null;

  return prisma.user.upsert({
    where: { workspaceId },
    update: {},
    create: {
      workspaceId,
      email: `${workspaceId}@workspace.local`,
      name: "Workspace",
    },
  });
}
