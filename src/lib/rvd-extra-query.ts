import { queryOptions } from "@tanstack/react-query";
import { getExtraData } from "./rvd-extra.functions";
export const extraQuery = (month: string) =>
  queryOptions({
    queryKey: ["rvd-extra", month],
    queryFn: () => getExtraData({ data: { month } }),
    staleTime: 10000,
  });
