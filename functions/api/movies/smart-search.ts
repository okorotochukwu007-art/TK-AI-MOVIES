/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { searchMoviesOutsideApp } from '../../../src/server/movieSearchService.ts';
import { repo } from '../../../src/server/supabaseRepo.ts';
import { SearchSortOption } from '../../../src/types/cinema.ts';

interface CloudflarePagesContext {
  request: Request;
  env: Record<string, string | undefined>;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

function parseSortParam(raw: unknown): SearchSortOption | undefined {
  const val = String(raw || '').toLowerCase();
  if (val === 'latest' || val === 'trending' || val === 'popular' || val === 'top_rated') {
    return val as SearchSortOption;
  }
  return undefined;
}

function hydrateProcessEnv(env: Record<string, string | undefined>) {
  if (!env) return;
  if (env.TMDB_API_KEY) process.env.TMDB_API_KEY = env.TMDB_API_KEY;
  if (env.VITE_TMDB_API_KEY && !process.env.TMDB_API_KEY) process.env.TMDB_API_KEY = env.VITE_TMDB_API_KEY;
  if (env.YOUTUBE_API_KEY) process.env.YOUTUBE_API_KEY = env.YOUTUBE_API_KEY;
  if (env.SUPABASE_URL) process.env.SUPABASE_URL = env.SUPABASE_URL;
  if (env.VITE_SUPABASE_URL && !process.env.SUPABASE_URL) process.env.SUPABASE_URL = env.VITE_SUPABASE_URL;
  if (env.SUPABASE_ANON_KEY) process.env.SUPABASE_ANON_KEY = env.SUPABASE_ANON_KEY;
  if (env.VITE_SUPABASE_ANON_KEY && !process.env.SUPABASE_ANON_KEY) process.env.SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY;
  if (env.SUPABASE_SERVICE_ROLE_KEY) process.env.SUPABASE_SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;
  if (env.SUPABASE_SERVICE_ROLE_K && !process.env.SUPABASE_SERVICE_ROLE_KEY) process.env.SUPABASE_SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_K;
  if (env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
  if (env.VITE_GEMINI_API_KEY && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = env.VITE_GEMINI_API_KEY;
}

export async function onRequestGet(context: CloudflarePagesContext): Promise<Response> {
  try {
    hydrateProcessEnv(context.env);
    const url = new URL(context.request.url);
    const query = (url.searchParams.get('q') || url.searchParams.get('query') || '').trim();
    if (!query || query.length < 2) {
      return new Response(JSON.stringify({ error: 'Please enter at least 2 characters.' }), { status: 400, headers: CORS_HEADERS });
    }
    const sort = parseSortParam(url.searchParams.get('sort'));
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const categoryId = url.searchParams.get('categoryId') || undefined;
    const skipCorrection = url.searchParams.get('skipCorrection') === 'true';

    const existingMovies = await repo.getMovies(false);
    const existingVideoIds = new Set(existingMovies.map((m) => m.youtubeVideoId));
    const result = await searchMoviesOutsideApp(query, existingVideoIds, {
      sort,
      page,
      categoryId,
      skipCorrection,
      existingMovies,
    });
    return new Response(JSON.stringify(result), { status: 200, headers: CORS_HEADERS });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || 'Smart movie search failed.' }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestPost(context: CloudflarePagesContext): Promise<Response> {
  try {
    hydrateProcessEnv(context.env);
    const body = (await context.request.json().catch(() => ({}))) as {
      query?: string;
      existingVideoIds?: string[];
      sort?: SearchSortOption;
      page?: number;
      categoryId?: string;
      skipCorrection?: boolean;
    };
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    if (!query || query.length < 2) {
      return new Response(JSON.stringify({ error: 'Please enter at least 2 characters.' }), { status: 400, headers: CORS_HEADERS });
    }
    const sort = parseSortParam(body.sort);
    const page = Math.max(1, Number(body.page) || 1);
    const categoryId = body.categoryId ? String(body.categoryId) : undefined;
    const skipCorrection = Boolean(body.skipCorrection);

    const existingMovies = await repo.getMovies(false);
    const existingVideoIds = new Set(existingMovies.map((m) => m.youtubeVideoId));
    const result = await searchMoviesOutsideApp(query, existingVideoIds, {
      sort,
      page,
      categoryId,
      skipCorrection,
      existingMovies,
    });
    return new Response(JSON.stringify(result), { status: 200, headers: CORS_HEADERS });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || 'Smart movie search failed.' }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
