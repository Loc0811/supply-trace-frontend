export const controlClassName = 'block w-full rounded-md border border-[#e6dfd5] bg-white px-3.5 py-3 font-inter text-base leading-[23px] font-medium text-[#322b24] placeholder:font-normal placeholder:text-[#685f54] aria-invalid:border-[#b42318] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#805209] disabled:cursor-not-allowed disabled:opacity-60 read-only:bg-[#fbf8f1] md:text-[15px]';

export function fieldDescriptionIds(id: string, hasHint: boolean, hasError: boolean, describedBy?: string) {
  return [describedBy, hasHint && `${id}-hint`, hasError && `${id}-error`].filter(Boolean).join(' ') || undefined;
}
