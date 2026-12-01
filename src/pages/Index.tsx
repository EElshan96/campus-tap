import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';

const steps = [
  {
    n: '01',
    title: 'Start a session',
    desc: 'Pick a course, name the session — "Week 3, Tuesday" — and optionally pin the lecture hall on a map.',
  },
  {
    n: '02',
    title: 'Put the code on screen',
    desc: 'A QR code appears on the projector and changes every few seconds, so a photo sent to a friend stops working.',
  },
  {
    n: '03',
    title: 'Students scan and they’re in',
    desc: 'They enter their VUnet ID on their own phone. No app, no account. One check-in per student.',
  },
];

export default function Index() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="container mx-auto px-6 py-6 flex items-center justify-between max-w-6xl">
        <span className="text-sm font-semibold tracking-tight">
          VU <span className="text-muted-foreground font-normal">/ Attendance</span>
        </span>
        <Link to="/teacher/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
          Teacher sign in
        </Link>
      </header>

      <main className="flex-1">
        <section className="container mx-auto px-6 max-w-6xl pt-16 md:pt-28 pb-20 border-b border-border">
          <p className="text-xs uppercase tracking-[0.18em] text-primary font-medium mb-8">
            School of Business and Economics
          </p>
          <h1 className="font-serif font-normal tracking-tight text-5xl md:text-7xl lg:text-8xl leading-[0.95] max-w-4xl">
            Take attendance in the time it takes to <em className="text-primary">open your slides.</em>
          </h1>
          <div className="mt-12 flex flex-col md:flex-row md:items-end md:justify-between gap-8">
            <p className="text-lg text-muted-foreground max-w-md leading-relaxed">
              Show a QR code at the start of class. Students scan it with their phone. You get a clean list you can export.
            </p>
            <Button asChild size="lg" className="rounded-full px-7 h-12 self-start md:self-auto">
              <Link to="/teacher/login">
                Start as a teacher <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>

        <section className="container mx-auto px-6 max-w-6xl py-20">
          <h2 className="text-sm font-medium text-muted-foreground mb-10">How it works</h2>
          <ol className="grid md:grid-cols-3 gap-x-10 gap-y-12">
            {steps.map(s => (
              <li key={s.n} className="border-t border-foreground pt-5">
                <span className="font-mono text-xs text-muted-foreground">{s.n}</span>
                <h3 className="font-serif font-normal text-3xl mt-3 mb-3">{s.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="container mx-auto px-6 max-w-6xl pb-24">
          <div className="rounded-2xl bg-secondary px-8 py-10 md:px-12 grid md:grid-cols-[1fr_2fr] gap-6">
            <h2 className="font-serif font-normal text-3xl">On privacy</h2>
            <p className="text-muted-foreground leading-relaxed">
              We store a student’s VUnet ID, name and check-in time — nothing else. When a session uses a location check,
              the phone’s position is compared once and thrown away. Records are deleted automatically after the retention
              period you choose.
            </p>
          </div>
        </section>
      </main>

      <footer className="container mx-auto px-6 max-w-6xl py-8 border-t border-border text-xs text-muted-foreground">
        © {new Date().getFullYear()} Vrije Universiteit Amsterdam - SBE - Edona Elshan
      </footer>
    </div>
  );
}
