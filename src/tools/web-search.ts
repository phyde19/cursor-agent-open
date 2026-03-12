// Web search requires an external search API (Brave Search, Google Custom Search,
// SerpAPI, etc.). Configure a search provider and API key to enable this tool.

export async function handleWebSearch(input: Record<string, any>, _workspacePath: string): Promise<string> {
  const searchTerm: string = input.search_term;

  if (!searchTerm || typeof searchTerm !== 'string') {
    throw new Error('search_term must be a non-empty string');
  }

  return (
    `Web search is not available without an API key.\n` +
    `Search term: "${searchTerm}"\n\n` +
    `To enable web search, configure one of:\n` +
    `  - BRAVE_SEARCH_API_KEY for Brave Search\n` +
    `  - GOOGLE_SEARCH_API_KEY + GOOGLE_SEARCH_CX for Google Custom Search\n` +
    `  - SERP_API_KEY for SerpAPI`
  );
}
