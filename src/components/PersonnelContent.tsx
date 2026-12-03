import React, { useCallback, useEffect, useState } from 'react';
import { personnelApi } from '@/lib/api';
import type { PersonnelRecord } from '@/data/initialData';
import { useToast } from '@/components/ui/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { HardHat, PlusCircle, Edit, Trash2, Search, Loader2 } from 'lucide-react';

export const PersonnelContent: React.FC = () => {
  const { toast } = useToast();
  const [list, setList] = useState<PersonnelRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PersonnelRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    code: '',
    name: '',
    unit: '',
    jobTitle: '',
  });

  const fetchPersonnel = useCallback(async () => {
    try {
      const data = await personnelApi.getAll();
      setList(data);
    } catch {
      toast({
        title: 'خطا',
        description: 'امکان بارگذاری لیست پرسنل وجود ندارد',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchPersonnel();
  }, [fetchPersonnel]);

  const openCreate = () => {
    setEditing(null);
    setForm({ code: '', name: '', unit: '', jobTitle: '' });
    setDialogOpen(true);
  };

  const openEdit = (p: PersonnelRecord) => {
    setEditing(p);
    setForm({
      code: p.code,
      name: p.name,
      unit: p.unit,
      jobTitle: p.jobTitle,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.code.trim() || !form.name.trim()) {
      toast({ title: 'خطا', description: 'کد پرسنلی و نام الزامی هستند', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await personnelApi.update(editing.id, form);
        toast({ title: 'موفق', description: 'مشخصات پرسنل بروزرسانی شد' });
      } else {
        await personnelApi.create(form);
        toast({ title: 'موفق', description: 'پرسنل جدید ثبت شد' });
      }
      await fetchPersonnel();
      setDialogOpen(false);
    } catch (err: unknown) {
      toast({
        title: 'خطا',
        description: err instanceof Error ? err.message : 'خطا در ذخیره اطلاعات پرسنل',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await personnelApi.remove(id);
      setList((prev) => prev.filter((item) => item.id !== id));
      toast({ title: 'موفق', description: 'رکورد پرسنلی حذف شد' });
    } catch {
      toast({ title: 'خطا', description: 'امکان حذف پرسنل وجود ندارد', variant: 'destructive' });
    }
  };

  const filtered = list.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.unit.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.jobTitle.toLowerCase().includes(searchTerm.toLowerCase())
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
          <HardHat className="w-7 h-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">مدیریت پرسنل</h1>
            <p className="text-sm text-muted-foreground">بانک اطلاعاتی پرسنل مشترک با سایر سامانه‌های داخلی شرکت</p>
          </div>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <PlusCircle className="w-4 h-4" />
          افزودن پرسنل
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="جستجو بر اساس کد پرسنلی، نام، واحد یا عنوان شغلی..."
          className="pr-10"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>فهرست پرسنل ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>کد پرسنلی</TableHead>
                <TableHead>نام و نام خانوادگی</TableHead>
                <TableHead>واحد / بخش</TableHead>
                <TableHead>عنوان شغلی</TableHead>
                <TableHead className="text-left">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono">{p.code}</TableCell>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell>{p.unit}</TableCell>
                  <TableCell>{p.jobTitle}</TableCell>
                  <TableCell className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" onClick={() => openEdit(p)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => handleDelete(p.id)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    پرسنلی یافت نشد
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'ویرایش مشخصات پرسنل' : 'ثبت پرسنل جدید'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>کد پرسنلی</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="مثال: DS-1005"
              />
            </div>
            <div>
              <Label>نام و نام خانوادگی</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="نام کامل"
              />
            </div>
            <div>
              <Label>واحد</Label>
              <Input
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                placeholder="واحد یا بخش"
              />
            </div>
            <div>
              <Label>عنوان شغلی</Label>
              <Input
                value={form.jobTitle}
                onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                placeholder="سمت یا عنوان شغلی"
              />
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

export default PersonnelContent;
