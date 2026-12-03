import { CalendarCheck2, CheckCircle2, Droplets, Layers } from 'lucide-react';

const STEPS = [
  {
    number: '01',
    title: 'Choose Your Service',
    description:
      'Pick specialized care for your shoes, bags, hats, or helmets, plus any optional additional treatments.',
    Icon: Layers,
  },
  {
    number: '02',
    title: 'Place Your Order',
    description:
      'Book online in seconds with your preferred store drop-off schedule and get an instant Order ID.',
    Icon: CalendarCheck2,
  },
  {
    number: '03',
    title: 'We Clean Your Items',
    description:
      'Our team inspects, deep-cleans, sanitizes, and checks quality while keeping you updated via WhatsApp.',
    Icon: Droplets,
  },
  {
    number: '04',
    title: 'Your Items Are Ready',
    description:
      'Collect your freshly restored essentials around FEB UI, Depok and earn loyalty points on completion.',
    Icon: CheckCircle2,
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-20 bg-white border-y border-[#10233D]/8">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium tracking-wide text-[#2E6BC6] mb-2">
            How It Works · Four Simple Steps
          </p>
          <h2
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#10233D]"
            style={{ textWrap: 'balance' }}
          >
            Designed for busy campus schedules
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {STEPS.map((step) => {
            const Icon = step.Icon;
            return (
              <div
                key={step.number}
                className="flex flex-col justify-between rounded-3xl border border-[#10233D]/10 bg-[#FAF8F3] p-6"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF2FB] text-[#2E6BC6]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#435670] tabular-nums">
                      {step.number}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#10233D] mb-2">{step.title}</h3>
                  <p className="text-sm text-[#435670] leading-relaxed">{step.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
