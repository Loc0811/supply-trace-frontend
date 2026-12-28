import { Layers } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { StatusBadge } from './StatusBadge';

interface FeaturePlaceholderProps {
  title: string;
  description: string;
  sprint: string;
  featurePath: string;
  endpoints: string[];
}

export function FeaturePlaceholder({
  title,
  description,
  sprint,
  featurePath,
  endpoints,
}: FeaturePlaceholderProps) {
  return (
    <div className="max-w-4xl">
      <PageHeader
        title={title}
        description={description}
        action={<StatusBadge label={sprint} tone="info" />}
      />

      <div className="bg-surface-container-low rounded-2xl border border-outline-variant/60 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 text-on-surface">
          <div className="w-9 h-9 rounded-xl bg-primary-container text-primary flex items-center justify-center">
            <Layers size={18} />
          </div>
          <div>
            <p className="font-bold text-sm">Khung module đã sẵn sàng triển khai</p>
            <p className="text-xs text-on-surface-variant font-mono">{featurePath}</p>
          </div>
        </div>

        <div className="border-t border-outline-variant/50 pt-4">
          <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">
            Backend API tương ứng (supply-trace-backend)
          </p>
          <ul className="space-y-1.5">
            {endpoints.map((ep) => (
              <li
                key={ep}
                className="text-xs font-mono bg-surface px-3 py-1.5 rounded-lg text-on-surface border border-outline-variant/40"
              >
                {ep}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
