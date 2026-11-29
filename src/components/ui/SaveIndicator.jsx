import { AlertCircle, Check, Cloud, Loader2 } from 'lucide-react';

export default function SaveIndicator({ status }) {
  if (status === 'saving') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span className="hidden sm:inline">Guardando...</span>
      </span>
    );
  }

  if (status === 'error') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
        <AlertCircle className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Error al guardar</span>
      </span>
    );
  }

  if (status === 'saved') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
        <Check className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Guardado en la nube ✓</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-neutral-400 dark:text-neutral-500">
      <Cloud className="h-3.5 w-3.5" />
      <span className="hidden md:inline">Guardado en la nube ✓</span>
    </span>
  );
}
