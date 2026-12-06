import { queryOptions } from "@tanstack/react-query";
import { getRvdData } from "./rvd.functions";
export const rvdQuery = (month: string) =>
  queryOptions({
    queryKey: ["rvd", month],
    queryFn: () => getRvdData({ data: { month } }),
    staleTime: 15000,
  });
