import React, { useCallback, useEffect, useState } from 'react';
import { checklistsApi } from '@/lib/api';
import type { ChecklistItem, ChecklistRecord } from '@/data/initialData';
import { useToast } from '@/components/ui/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckSquare, PlusCircle, Edit, Trash2, Search, Loader2, Plus, X } from 'lucide-react';

const CATEGORIES = ['کار در ارتفاع', 'کار گرم', 'فضای بسته', 'برق صنعتی', 'باربرداری', 'عمومی'];

export const ChecklistsContent: React.FC = () => {
  const { toast } = useToast();
  const [checklists, setChecklists] = useState<ChecklistRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ChecklistRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('عمومی');
  const [isActive, setIsActive] = useState(true);
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [newItemText, setNewItemText] = useState('');
  const [newItemRequired, setNewItemRequired] = useState(true);

  const fetchChecklists = useCallback(async () => {
    try {
      const data = await checklistsApi.getAll();
      setChecklists(data);
    } catch {
      toast({
        title: 'خطا',
        description: 'امکان بارگذاری چک‌لیست‌ها وجود ندارد',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchChecklists();
  }, [fetchChecklists]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setCategory('عمومی');
    setIsActive(true);
    setItems([]);
    setNewItemText('');
    setNewItemRequired(true);
    setDialogOpen(true);
  };

  const openEdit = (chk: ChecklistRecord) => {
    setEditing(chk);
    setTitle(chk.title);
    setCategory(chk.category);
    setIsActive(chk.isActive);
    setItems(chk.items || []);
    setNewItemText('');
    setNewItemRequired(true);
    setDialogOpen(true);
  };

  const addDraftItem = () => {
    const txt = newItemText.trim();
    if (!txt) return;
    setItems((prev) => [
      ...prev,
      { id: `item-${Date.now()}-${prev.length}`, text: txt, required: newItemRequired, checked: false },
    ]);
    setNewItemText('');
  };

  const removeDraftItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast({ title: 'خطا', description: 'عنوان چک‌لیست الزامی است', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await checklistsApi.update(editing.id, { title: title.trim(), category, isActive, items });
        toast({ title: 'موفق', description: 'چک‌لیست با موفقیت بروزرسانی شد' });
      } else {
        await checklistsApi.create({ title: title.trim(), category, isActive, items });
        toast({ title: 'موفق', description: 'چک‌لیست جدید با موفقیت ثبت شد' });
      }
      await fetchChecklists();
      setDialogOpen(false);
    } catch (err: unknown) {
      toast({
        title: 'خطا',
        description: err instanceof Error ? err.message : 'خطا در ذخیره چک‌لیست',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await checklistsApi.remove(id);
      setChecklists((prev) => prev.filter((c) => c.id !== id));
      toast({ title: 'موفق', description: 'چک‌لیست حذف شد' });
    } catch {
      toast({ title: 'خطا', description: 'خطا در حذف چک‌لیست', variant: 'destructive' });
    }
  };

  const handleToggleItemCheck = async (chk: ChecklistRecord, itemId: string) => {
    const updatedItems = chk.items.map((item) =>
      item.id === itemId ? { ...item, checked: !item.checked } : item
    );
    try {
      const updated = await checklistsApi.update(chk.id, { items: updatedItems });
      setChecklists((prev) => prev.map((c) => (c.id === chk.id ? updated : c)));
    } catch {
      toast({ title: 'خطا', description: 'بروزرسانی وضعیت آیتم انجام نشد', variant: 'destructive' });
    }
  };

  const filtered = checklists.filter(
    (c) =>
      c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[240px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CheckSquare className="w-7 h-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">چک‌لیست‌های کار ایمن</h1>
            <p className="text-sm text-muted-foreground">مدیریت و بازرسی چک‌لیست‌های ایمنی پیش از شروع کار</p>
          </div>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <PlusCircle className="w-4 h-4" />
          چک‌لیست جدید
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="جستجو در عنوان یا دسته‌بندی..."
          className="pr-10"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filtered.map((chk) => {
          const completedCount = chk.items.filter((i) => i.checked).length;
          return (
            <Card key={chk.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">{chk.title}</CardTitle>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="outline">{chk.category}</Badge>
                      <Badge variant={chk.isActive ? 'default' : 'secondary'}>
                        {chk.isActive ? 'فعال' : 'غیرفعال'}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {completedCount} از {chk.items.length} مورد بررسی شده
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" onClick={() => openEdit(chk)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => handleDelete(chk.id)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {chk.items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">آیتمی ثبت نشده است</p>
                ) : (
                  <div className="space-y-2">
                    {chk.items.map((item) => (
                      <label
                        key={item.id}
                        className="flex items-start gap-2.5 p-2 rounded-md border bg-muted/30 cursor-pointer hover:bg-muted/60 transition-colors"
                      >
                        <Checkbox
                          checked={Boolean(item.checked)}
                          onCheckedChange={() => handleToggleItemCheck(chk, item.id)}
                          className="mt-0.5"
                        />
                        <span className={`text-sm flex-1 ${item.checked ? 'line-through text-muted-foreground' : ''}`}>
                          {item.text}
                        </span>
                        {item.required && (
                          <Badge variant="outline" className="text-[10px]">
                            الزامی
                          </Badge>
                        )}
                      </label>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'ویرایش چک‌لیست' : 'ایجاد چک‌لیست کار ایمن'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>عنوان چک‌لیست</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: چک‌لیست ایمنی کار در ارتفاع" />
            </div>

            <div>
              <Label>دسته‌بندی</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between">
              <Label>وضعیت فعال</Label>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>

            <div className="space-y-2 border-t pt-4">
              <Label>آیتم‌های کنترلی</Label>
              <div className="flex gap-2">
                <Input
                  value={newItemText}
                  onChange={(e) => setNewItemText(e.target.value)}
                  placeholder="متن بند ایمنی..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addDraftItem();
                    }
                  }}
                />
                <Button type="button" variant="secondary" onClick={addDraftItem}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Checkbox
                  checked={newItemRequired}
                  onCheckedChange={(checked) => setNewItemRequired(Boolean(checked))}
                />
                <span>این مورد هنگام بازرسی الزامی است</span>
              </div>

              <div className="space-y-1.5 mt-2">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 p-2 rounded border text-sm">
                    <span className="flex-1">{item.text}</span>
                    {item.required && <Badge variant="outline">الزامی</Badge>}
                    <Button type="button" size="icon" variant="ghost" onClick={() => removeDraftItem(item.id)}>
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                انصراف
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? 'در حال ذخیره...' : 'ذخیره'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ChecklistsContent;
