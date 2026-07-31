'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '@/store/auth-store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  ListTodo,
  Plus,
  Search,
  LogOut,
  Trash2,
  Pencil,
  CircleDot,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  LayoutGrid,
  Loader2,
  X,
  CalendarDays,
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';

interface Task {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType; empty: string }> = {
  TODO: { label: 'To Do', color: 'text-slate-700', bg: 'bg-slate-100 border-slate-200', icon: CircleDot, empty: 'No tasks to do' },
  IN_PROGRESS: { label: 'In Progress', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200', icon: Clock, empty: 'No tasks in progress' },
  DONE: { label: 'Done', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200', icon: CheckCircle2, empty: 'No completed tasks' },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  HIGH: { label: 'High', color: 'bg-red-100 text-red-700 border-red-200', dot: 'bg-red-500' },
  MEDIUM: { label: 'Medium', color: 'bg-amber-100 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  LOW: { label: 'Low', color: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' },
};

export function TaskBoard() {
  const { user, token, logout } = useAuthStore();
  const { toast } = useToast();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');

  // Task form state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formStatus, setFormStatus] = useState('TODO');
  const [formPriority, setFormPriority] = useState('MEDIUM');
  const [formDueDate, setFormDueDate] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Stats
  const [stats, setStats] = useState<Record<string, number>>({});

  const fetchTasks = useCallback(async () => {
 try {
      const params = new URLSearchParams();
      if (filterStatus !== 'ALL') params.set('status', filterStatus);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      const url = `/api/tasks${params.toString() ? `?${params.toString()}` : ''}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setTasks(data.tasks);
        const statsMap: Record<string, number> = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
        (data.stats || []).forEach((s: { status: string; _count: { status: number } }) => {
          statsMap[s.status] = s._count.status;
        });
        setStats(statsMap);
      }
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [token, filterStatus, searchQuery]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const openCreate = () => {
    setEditingTask(null);
    setFormTitle('');
    setFormDesc('');
    setFormStatus('TODO');
    setFormPriority('MEDIUM');
    setFormDueDate('');
    setIsFormOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditingTask(task);
    setFormTitle(task.title);
    setFormDesc(task.description || '');
    setFormStatus(task.status);
    setFormPriority(task.priority);
    setFormDueDate(task.dueDate ? task.dueDate.split('T')[0] : '');
    setIsFormOpen(true);
  };

  const handleFormSubmit = async () => {
    if (!formTitle.trim()) return;
    setFormLoading(true);
    try {
      const body: Record<string, unknown> = {
        title: formTitle,
        description: formDesc || null,
        status: formStatus,
        priority: formPriority,
        dueDate: formDueDate || null,
      };

      const isEdit = !!editingTask;
      const url = isEdit ? `/api/tasks/${editingTask.id}` : '/api/tasks';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (res.ok) {
        toast({
          title: isEdit ? 'Task updated' : 'Task created',
          description: isEdit ? 'Changes saved successfully.' : 'New task added to your board.',
        });
        setIsFormOpen(false);
        fetchTasks();
      } else {
        toast({ title: 'Error', description: data.error, variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Error', description: 'Network error. Try again.', variant: 'destructive' });
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/tasks/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        toast({ title: 'Task deleted', description: 'The task has been removed.' });
        setDeleteTarget(null);
        fetchTasks();
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to delete task.', variant: 'destructive' });
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleStatusChange = async (task: Task, newStatus: string) => {
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        toast({
          title: 'Status updated',
          description: `Task moved to ${STATUS_CONFIG[newStatus]?.label || newStatus}`,
        });
        fetchTasks();
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to update status.', variant: 'destructive' });
    }
  };

  const filteredTasks = tasks.filter((t) => filterStatus === 'ALL' || t.status === filterStatus);
  const groupedTasks = {
    TODO: filteredTasks.filter((t) => t.status === 'TODO'),
    IN_PROGRESS: filteredTasks.filter((t) => t.status === 'IN_PROGRESS'),
    DONE: filteredTasks.filter((t) => t.status === 'DONE'),
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const isOverdue = (dateStr: string | null) => {
    if (!dateStr) return false;
    return new Date(dateStr) < new Date();
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4 sm:px-6 h-16">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
              <ListTodo className="w-5 h-5" />
            </div>
            <h1 className="text-lg font-bold tracking-tight hidden sm:block">TaskFlow</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-semibold">
                {user?.name?.charAt(0).toUpperCase()}
              </div>
              <span className="text-sm font-medium hidden sm:block">{user?.name}</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={logout}
              className="text-muted-foreground hover:text-destructive"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Welcome & Stats */}
        <div className="space-y-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              Welcome back, {user?.name?.split(' ')[0]} 👋
            </h2>
            <p className="text-muted-foreground mt-1">Here&apos;s what&apos;s on your plate today.</p>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
              <Card key={key} className={`${cfg.bg} border`}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">{cfg.label}</p>
                      <p className="text-2xl font-bold mt-1">{stats[key] || 0}</p>
                    </div>
                    <cfg.icon className={`w-6 h-6 ${cfg.color} opacity-50`} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[150px]">
                <LayoutGrid className="w-4 h-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Tasks</SelectItem>
                <SelectItem value="TODO">To Do</SelectItem>
                <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                <SelectItem value="DONE">Done</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={openCreate} className="gap-2">
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Task</span>
            </Button>
          </div>
        </div>

        {/* Kanban Board */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="space-y-3">
                <Skeleton className="h-8 w-24" />
                {[1, 2, 3].map((j) => (
                  <Skeleton key={j} className="h-28 w-full rounded-xl" />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {Object.entries(STATUS_CONFIG).map(([status, cfg]) => {
              const columnTasks = groupedTasks[status as keyof typeof groupedTasks] || [];
              return (
                <div key={status} className="space-y-3">
                  {/* Column Header */}
                  <div className="flex items-center gap-2 px-1">
                    <div className={`w-2.5 h-2.5 rounded-full ${status === 'TODO' ? 'bg-slate-400' : status === 'IN_PROGRESS' ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                    <h3 className="font-semibold text-sm">{cfg.label}</h3>
                    <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                      {columnTasks.length}
                    </span>
                  </div>

                  {/* Cards */}
                  <div className="space-y-2.5">
                    {columnTasks.length === 0 ? (
                      <div className={`rounded-xl border border-dashed ${cfg.bg} p-6 text-center`}>
                        <p className="text-sm text-muted-foreground">{cfg.empty}</p>
                      </div>
                    ) : (
                      columnTasks.map((task) => (
                        <Card
                          key={task.id}
                          className="group hover:shadow-md transition-all duration-200 border-border/60"
                        >
                          <CardContent className="p-4 space-y-3">
                            {/* Top row: priority + actions */}
                            <div className="flex items-center justify-between">
                              <Badge
                                variant="outline"
                                className={`text-[10px] px-2 py-0.5 ${PRIORITY_CONFIG[task.priority]?.color || ''}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${PRIORITY_CONFIG[task.priority]?.dot || ''}`} />
                                {PRIORITY_CONFIG[task.priority]?.label || task.priority}
                              </Badge>
                              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => openEdit(task)}
                                  aria-label="Edit task"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive hover:text-destructive"
                                  onClick={() => setDeleteTarget(task)}
                                  aria-label="Delete task"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </div>

                            {/* Title & Description */}
                            <div>
                              <h4 className="font-medium text-sm leading-snug">{task.title}</h4>
                              {task.description && (
                                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{task.description}</p>
                              )}
                            </div>

                            {/* Footer: due date + status quick-change */}
                            <div className="flex items-center justify-between pt-1">
                              {task.dueDate ? (
                                <span
                                  className={`flex items-center gap-1 text-xs ${isOverdue(task.dueDate) && task.status !== 'DONE' ? 'text-destructive font-medium' : 'text-muted-foreground'}`}
                                >
                                  {isOverdue(task.dueDate) && task.status !== 'DONE' ? (
                                    <AlertTriangle className="w-3 h-3" />
                                  ) : (
                                    <CalendarDays className="w-3 h-3" />
                                  )}
                                  {formatDate(task.dueDate)}
                                </span>
                              ) : (
                                <span />
                              )}
                              <Select
                                value={task.status}
                                onValueChange={(v) => handleStatusChange(task, v)}
                              >
                                <SelectTrigger className="h-7 w-[110px] text-xs">
                                  <ArrowUpRight className="w-3 h-3 mr-1" />
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                                    <SelectItem key={k} value={k}>
                                      {v.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </CardContent>
                        </Card>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {filteredTasks.length === 0 && !loading && searchQuery && (
          <div className="text-center py-12">
            <Search className="w-10 h-10 mx-auto text-muted-foreground/40" />
            <p className="text-muted-foreground mt-3">No tasks match &ldquo;{searchQuery}&rdquo;</p>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">TaskFlow — Built with Next.js, Prisma & JWT Auth</p>
          <p className="text-xs text-muted-foreground">EncoderX Internship Week 1</p>
        </div>
      </footer>

      {/* Create/Edit Dialog */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingTask ? 'Edit Task' : 'Create New Task'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="task-title">Title *</Label>
              <Input
                id="task-title"
                placeholder="What needs to be done?"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="task-desc">Description</Label>
              <Textarea
                id="task-desc"
                placeholder="Add more details..."
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={formStatus} onValueChange={setFormStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select value={formPriority} onValueChange={setFormPriority}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(PRIORITY_CONFIG).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="task-due">Due Date</Label>
              <Input
                id="task-due"
                type="date"
                value={formDueDate}
                onChange={(e) => setFormDueDate(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleFormSubmit} disabled={!formTitle.trim() || formLoading}>
              {formLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : editingTask ? 'Save Changes' : 'Create Task'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Task</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &ldquo;{deleteTarget?.title}&rdquo;? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleteLoading}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
