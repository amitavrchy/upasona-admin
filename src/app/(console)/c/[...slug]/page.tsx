'use client';

import { useParams } from 'next/navigation';
import { ResourceEditor } from '@/components/resource-editor';
import { ResourceList } from '@/components/resource-list';
import { Gate } from '@/components/ui';
import { isUuid } from '@/lib/format';
import { resourceByPath } from '@/lib/resources';

/** /c/<type path> lists a content type; /c/<type path>/<id> or /new edits one item. */
export default function ResourcePage() {
  const { slug } = useParams<{ slug: string[] }>();
  const last = slug[slug.length - 1] ?? '';
  const isItem = last === 'new' || isUuid(last);
  const path = (isItem ? slug.slice(0, -1) : slug).join('/');
  const res = resourceByPath(path);
  if (!res) {
    return (
      <div className="panel panel-pad">
        <h1>Page not found</h1>
        <p className="muted">There is no content type at {path}. Pick one from the menu.</p>
      </div>
    );
  }
  return (
    <Gate module={res.module}>
      {isItem ? <ResourceEditor key={last} res={res} id={last === 'new' ? null : last} /> : <ResourceList key={path} res={res} />}
    </Gate>
  );
}
