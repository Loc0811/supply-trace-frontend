import type { ReactNode } from 'react';

const milestones = ['Nhật ký sản xuất', 'Hành trình vận chuyển', 'Xác nhận nhập kho'];

interface AuthLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
  variant?: 'login' | 'register' | 'account';
}

export function AuthLayout({ title, description, children, footer, variant = 'login' }: AuthLayoutProps) {
  return (
    <main className="grid min-h-svh grid-cols-1 grid-rows-[auto_1fr] bg-surface font-inter text-on-surface md:grid-cols-[42%_minmax(0,1fr)] md:grid-rows-none">
      <aside className="flex flex-col bg-on-surface p-6 text-white md:px-8 md:py-16 min-[68.8125rem]:px-[clamp(32px,4.58vw,80px)]" aria-label="Supply Trace">
        <div className="flex items-center gap-3 whitespace-nowrap text-[23px] leading-[30px] font-bold text-primary md:gap-5 md:text-[28px] md:leading-[34px]">
          <span aria-hidden="true">◆</span> Supply Trace
        </div>
        <div className="flex flex-none flex-col justify-center pt-6 md:flex-1 md:gap-20 md:py-16 min-[68.8125rem]:gap-28">
          <div className="flex flex-col gap-3.5">
            <h2 className="font-inter text-[26px] leading-[1.2] font-bold tracking-[-0.5px] md:text-[clamp(28px,2.78vw,40px)]">Theo dõi từng lô hàng</h2>
            <p className="text-base leading-6 text-primary-container md:text-[clamp(17px,1.6vw,23px)] md:leading-7">Từ nơi sản xuất đến kho nhận hàng</p>
          </div>
          <ol className="hidden list-none flex-col ps-1.5 md:flex">
            {milestones.map((milestone, index) => (
              <li key={milestone} className="relative flex min-h-[100px] items-start gap-3 text-base leading-6 font-medium before:absolute before:start-[7px] before:top-5 before:-bottom-1 before:w-0.5 before:bg-sidebar-border last:min-h-6 last:before:hidden min-[68.8125rem]:gap-4 min-[68.8125rem]:text-[19px]">
                <span className="relative mt-1 size-4 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                <span className="ms-1 tabular-nums min-[68.8125rem]:ms-3" aria-hidden="true">0{index + 1}</span>
                <span>{milestone}</span>
              </li>
            ))}
          </ol>
        </div>
      </aside>
      <section className="flex min-w-0 items-start justify-center px-4 py-6 md:items-center md:p-8 min-[68.8125rem]:px-[clamp(28px,5vw,96px)] min-[68.8125rem]:py-12 min-[100rem]:px-24" aria-labelledby="auth-title">
        <div className={'w-full max-w-[554px] rounded-md border border-outline-variant bg-white px-6 py-8 md:px-7 md:py-10 min-[68.8125rem]:px-[49px] min-[68.8125rem]:py-[54px] ' + (variant === 'account' ? '' : 'md:min-h-[680px] min-[68.8125rem]:min-h-[728px]')}>
          <header className="flex flex-col gap-3 md:gap-[18px]">
            <h1 id="auth-title" className="font-inter text-[28px] leading-9 font-bold tracking-[-0.5px] md:text-[32px] md:leading-[39px]">{title}</h1>
            <p className="text-base leading-5 text-on-surface-variant">{description}</p>
          </header>
          {children}
          <p className={`flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-center text-[15px] leading-[22px] font-medium text-link [&_a]:font-semibold [&_a]:underline-offset-4 [&_a:hover]:underline [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-3 [&_a:focus-visible]:outline-link ${variant === 'register' ? 'mt-7' : 'mt-7 md:mt-10'}`}>{footer}</p>
        </div>
      </section>
    </main>
  );
}
