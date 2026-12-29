import { createClient } from "@/lib/supabase/server";
import {
  CreatorSearch,
  type CreatorResult,
} from "@/components/search/creator-search";

export default async function SearchPage() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("search_creators", {
    p_query: "",
    p_category: null,
    p_limit: 24,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Find creators</h1>
      <CreatorSearch initialCreators={(data ?? []) as CreatorResult[]} />
    </div>
  );
}
