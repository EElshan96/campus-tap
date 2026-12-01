import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, LogOut, Settings, Loader2, Trash2, ArrowRight, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';

interface CourseSummary {
  id: string;
  name: string;
  created_at: string;
  sessionCount: number;
  checkIns: number;
  lastSession: string | null;
  liveSessionId: string | null;
}

function relativeDate(iso: string) {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

async function fetchCourses(): Promise<CourseSummary[]> {
  const [{ data: classes, error }, { data: sessions }, { data: attendance }] = await Promise.all([
    supabase.from('classes').select('id, name, created_at').order('created_at', { ascending: false }),
    supabase.from('sessions').select('id, class_id, starts_at, ends_at'),
    supabase.from('attendance').select('session_id'),
  ]);
  if (error) throw error;
  const perSession = new Map<string, number>();
  (attendance || []).forEach(a => perSession.set(a.session_id, (perSession.get(a.session_id) || 0) + 1));
  return (classes || []).map(c => {
    const own = (sessions || []).filter(s => s.class_id === c.id)
      .sort((a, b) => b.starts_at.localeCompare(a.starts_at));
    return {
      ...c,
      sessionCount: own.length,
      checkIns: own.reduce((n, s) => n + (perSession.get(s.id) || 0), 0),
      lastSession: own[0]?.starts_at ?? null,
      liveSessionId: own.find(s => !s.ends_at)?.id ?? null,
    };
  });
}

export default function TeacherDashboard() {
  const { user, signOut, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const search = params.get('q') || '';
  const [newClassName, setNewClassName] = useState('');
  const [creating, setCreating] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState<CourseSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate('/teacher/login');
  }, [user, authLoading, navigate]);

  const { data: courses = [], isLoading } = useQuery({
    queryKey: ['courses', user?.id],
    queryFn: fetchCourses,
    enabled: !!user,
  });

  const filtered = useMemo(
    () => courses.filter(c => c.name.toLowerCase().includes(search.toLowerCase())),
    [courses, search],
  );
  const totals = useMemo(() => ({
    sessions: courses.reduce((n, c) => n + c.sessionCount, 0),
    checkIns: courses.reduce((n, c) => n + c.checkIns, 0),
  }), [courses]);

  const createClass = async () => {
    if (!newClassName.trim() || !user) return;
    setCreating(true);
    const { error } = await supabase.from('classes').insert({ name: newClassName.trim(), teacher_id: user.id });
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setNewClassName('');
      setDialogOpen(false);
      qc.invalidateQueries({ queryKey: ['courses'] });
      toast({ title: 'Course created' });
    }
    setCreating(false);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    const { error } = await supabase.from('classes').delete().eq('id', toDelete.id);
    setDeleting(false);
    if (error) {
      toast({ title: 'Could not delete course', description: error.message, variant: 'destructive' });
      return;
    }
    setToDelete(null);
    qc.invalidateQueries({ queryKey: ['courses'] });
    toast({ title: 'Course deleted' });
  };

  if (authLoading || (user && isLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const firstName = user?.email?.split('@')[0];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="container mx-auto px-6 py-5 max-w-5xl flex items-center justify-between">
          <span className="text-sm font-semibold tracking-tight">
            VU <span className="text-muted-foreground font-normal">/ Attendance</span>
          </span>
          <div className="flex items-center gap-1">
            <span className="hidden sm:inline text-xs text-muted-foreground mr-3">{user?.email}</span>
            <Button variant="ghost" size="sm" onClick={() => navigate('/teacher/settings')}>
              <Settings className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline">Settings</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 max-w-5xl py-12 md:py-16">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 pb-10 border-b border-border">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-primary font-medium mb-4">Welcome back, {firstName}</p>
            <h1 className="font-serif font-normal text-5xl md:text-6xl leading-none">Your courses</h1>
          </div>
          <Button className="rounded-full px-6 h-11 self-start md:self-auto" onClick={() => setDialogOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> New course
          </Button>
        </div>

        <dl className="grid grid-cols-3 border-b border-border">
          {[
            ['Courses', courses.length],
            ['Sessions held', totals.sessions],
            ['Check-ins', totals.checkIns],
          ].map(([label, value], i) => (
            <div key={label as string} className={`py-6 ${i > 0 ? 'pl-6 border-l border-border' : ''}`}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-serif text-4xl mt-1">{value}</dd>
            </div>
          ))}
        </dl>

        {courses.length === 0 ? (
          <div className="py-20 text-center">
            <h2 className="font-serif font-normal text-3xl mb-3">No courses yet</h2>
            <p className="text-muted-foreground text-sm mb-8">Create your first course to start taking attendance.</p>
            <Button className="rounded-full px-6" onClick={() => setDialogOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Create course
            </Button>
          </div>
        ) : (
          <>
            {courses.length > 3 && (
              <div className="relative mt-8 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search courses"
                  value={search}
                  onChange={e => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
                  className="pl-9 rounded-full"
                />
              </div>
            )}
            <ol className="mt-6">
              {filtered.map((c, i) => (
                <li
                  key={c.id}
                  className="group grid grid-cols-[2.5rem_1fr_auto] items-center gap-4 py-6 border-b border-border cursor-pointer"
                  onClick={() => navigate(`/teacher/course/${c.id}`)}
                >
                  <span className="font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <h3 className="font-serif font-normal text-2xl md:text-3xl truncate group-hover:text-primary transition-colors">
                        {c.name}
                      </h3>
                      {c.liveSessionId && (
                        <button
                          onClick={e => { e.stopPropagation(); navigate(`/teacher/session/${c.liveSessionId}`); }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-success/10 text-success text-xs font-medium px-2.5 py-1 hover:bg-success/20"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" /> Live now
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {c.sessionCount} {c.sessionCount === 1 ? 'session' : 'sessions'}
                      {' · '}{c.checkIns} check-ins
                      {' · '}{c.lastSession ? `Last session ${relativeDate(c.lastSession)}` : 'No sessions yet'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${c.name}`}
                      className="h-9 w-9 text-muted-foreground hover:text-destructive"
                      onClick={e => { e.stopPropagation(); setToDelete(c); }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </div>
                </li>
              ))}
              {filtered.length === 0 && (
                <li className="py-12 text-center text-sm text-muted-foreground">No courses match “{search}”.</li>
              )}
            </ol>
          </>
        )}
      </main>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-serif font-normal text-2xl">New course</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="course-name">Course name</Label>
            <Input
              id="course-name"
              placeholder="e.g., Business Intelligence & Analytics"
              value={newClassName}
              onChange={e => setNewClassName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && createClass()}
              maxLength={100}
              className="h-11"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button className="rounded-full" onClick={createClass} disabled={creating || !newClassName.trim()}>
              {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create course
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={o => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{toDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the course, its {toDelete?.sessionCount ?? 0} sessions and {toDelete?.checkIns ?? 0} check-ins. This can’t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={e => { e.preventDefault(); confirmDelete(); }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete course
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
