import { createClient } from "@/lib/supabase/server";
import {
  CreatorSearch,
  type CreatorResult,
} from "@/components/search/creator-search";

type Props = {
  searchParams: Promise<{ q?: string; category?: string }>;
};

export default async function SearchPage({ searchParams }: Props) {
  const { q = "", category = "" } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.rpc("search_creators", {
    p_query: q,
    p_category: category || null,
    p_limit: 24,
  });

  return (
    <CreatorSearch
      initialCreators={(data ?? []) as CreatorResult[]}
      initialQuery={q}
      initialCategory={category}
    />
  );
}
