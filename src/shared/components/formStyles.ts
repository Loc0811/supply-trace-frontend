export const controlClassName = 'block w-full rounded-md border border-outline-variant bg-white px-3.5 py-3 font-inter text-base leading-[23px] font-medium text-on-surface placeholder:font-normal placeholder:text-on-surface-variant aria-invalid:border-error focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-link disabled:cursor-not-allowed disabled:opacity-60 read-only:bg-surface md:text-[15px]';

export function fieldDescriptionIds(id: string, hasHint: boolean, hasError: boolean, describedBy?: string) {
  return [describedBy, hasHint && `${id}-hint`, hasError && `${id}-error`].filter(Boolean).join(' ') || undefined;
}
