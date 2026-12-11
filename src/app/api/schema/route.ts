import { NextResponse, type NextRequest } from 'next/server';
import doc from '@/generated/openapi.json';

type Op = { requestBody?: { content?: Record<string, { schema?: unknown }> }; parameters?: unknown[] };
const paths = (doc as unknown as { paths: Record<string, Record<string, Op>> }).paths;

/** Request-body schema (and query parameters) for one API operation, for schema-driven forms. */
export function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get('path') ?? '';
  const method = (request.nextUrl.searchParams.get('method') ?? 'post').toLowerCase();
  const op = paths[path]?.[method];
  if (!op) return NextResponse.json({ message: `No ${method.toUpperCase()} ${path} in the API document` }, { status: 404 });
  return NextResponse.json(
    { body: op.requestBody?.content?.['application/json']?.schema ?? null, parameters: op.parameters ?? [] },
    { headers: { 'Cache-Control': 'private, max-age=3600' } },
  );
}
