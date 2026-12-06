export type WorkspaceSearch = {
  month?: string;
  q?: string;
  sector?: string;
  category?: string;
  pending?: boolean;
};
export function workspaceSearch(input: Record<string, unknown>): WorkspaceSearch {
  const output: WorkspaceSearch = {};
  if (typeof input["month"] === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(input["month"]))
    output.month = input["month"];
  for (const key of ["q", "sector", "category"] as const)
    if (typeof input[key] === "string") output[key] = input[key].slice(0, 150);
  if (input["pending"] === true || input["pending"] === "true") output.pending = true;
  return output;
}
