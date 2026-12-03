import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  Home,
  AlertTriangle,
  Activity,
  FileText,
  PenTool,
  Shield,
  HeartPulse,
  GraduationCap,
  BarChart3,
  Sparkles,
  Settings,
  Users,
  Building2,
  KeyRound,
  LogOut,
  LogIn,
  User as UserIcon,
  ChevronsUpDown,
  ShieldCheck,
  Check,
  Moon,
  Sun,
  Languages,
  Loader2,
  CheckSquare,
  HardHat,
  LucideIcon
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar
} from '@/components/ui/sidebar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/hooks/use-toast';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: string | number;
  roles?: string[];
}

export interface SidebarNavGroup {
  label: string;
  items: SidebarNavItem[];
}

export interface UserProfileData {
  id?: string;
  email?: string | null;
  name?: string | null;
  role?: string | null;
  department?: string | null;
  avatarUrl?: string | null;
}

export interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  currentUser?: UserProfileData | null;
  onLogout?: () => Promise<void> | void;
  customGroups?: SidebarNavGroup[];
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeTab: controlledActiveTab,
  onTabChange,
  currentUser: propUser,
  onLogout,
  customGroups,
  side,
  ...props
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { language, toggleLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const { isMobile, setOpenMobile } = useSidebar();

  const [internalUser, setInternalUser] = useState<UserProfileData | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Fetch Supabase user and profile if not provided via props
  useEffect(() => {
    if (propUser !== undefined) return;

    let isMounted = true;

    const fetchUser = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          if (isMounted) setInternalUser(null);
          return;
        }

        const [profileRes, roleRes] = await Promise.all([
          supabase.from('user_profiles').select('*').eq('user_id', user.id).maybeSingle(),
          supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle()
        ]);

        if (isMounted) {
          setInternalUser({
            id: user.id,
            email: user.email,
            name: profileRes.data?.name || user.user_metadata?.name || user.email?.split('@')[0] || 'User',
            department: profileRes.data?.department || 'General',
            role: roleRes.data?.role || 'viewer'
          });
        }
      } catch (err) {
        if (import.meta.env.DEV) console.warn('Sidebar user fetch warning:', err);
      }
    };

    fetchUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        fetchUser();
      } else {
        if (isMounted) setInternalUser(null);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [propUser]);

  const effectiveUser = propUser !== undefined ? propUser : internalUser;

  // Determine current active item
  const currentTab = useMemo(() => {
    if (controlledActiveTab) return controlledActiveTab;
    if (location.pathname === '/auth') return 'auth';
    return searchParams.get('tab') || 'dashboard';
  }, [controlledActiveTab, location.pathname, searchParams]);

  // Default menu groups
  const defaultGroups: SidebarNavGroup[] = useMemo(() => {
    const isFa = language === 'fa';
    return [
      {
        label: isFa ? 'مرور کلی و داشبورد' : 'Overview & Dashboards',
        items: [
          { id: 'dashboard', label: t('dashboard') || (isFa ? 'داشبورد اصلی' : 'Main Dashboard'), icon: Home },
          { id: 'analytics', label: t('analytics') || (isFa ? 'تحلیل و آمار' : 'Analytics & Stats'), icon: BarChart3 },
        ]
      },
      {
        label: isFa ? 'مدیریت ایمنی و عملیات' : 'Safety & Operations',
        items: [
          { id: 'incidents', label: t('incidents') || (isFa ? 'مدیریت حوادث' : 'Incidents & Hazards'), icon: AlertTriangle },
          { id: 'risk', label: t('risk') || (isFa ? 'ارزیابی ریسک' : 'Risk Assessments'), icon: Shield },
          { id: 'checklists', label: isFa ? 'چک‌لیست‌های کار ایمن' : 'Safe Work Checklists', icon: CheckSquare },
          { id: 'permits', label: t('permits') || (isFa ? 'مجوزهای کار (PTW)' : 'Work Permits'), icon: FileText },
          { id: 'reports', label: t('reports') || (isFa ? 'گزارش‌های روزانه' : 'Daily Reports'), icon: PenTool },
          { id: 'ergonomics', label: t('ergonomics') || (isFa ? 'ارزیابی ارگونومی' : 'Ergonomic Evaluation'), icon: Activity },
        ]
      },
      {
        label: isFa ? 'سلامت شغلی، آموزش و پرسنل' : 'Health, Training & Personnel',
        items: [
          { id: 'personnel', label: isFa ? 'مدیریت پرسنل' : 'Personnel', icon: HardHat },
          { id: 'health-examinations', label: t('health_examinations') || (isFa ? 'معاینات طب کار' : 'Health Examinations'), icon: HeartPulse },
          { id: 'safety-training', label: t('safety_training') || (isFa ? 'آموزش‌های ایمنی' : 'Safety Training'), icon: GraduationCap },
        ]
      },
      {
        label: isFa ? 'هوش مصنوعی و بینش‌ها' : 'Intelligence & AI',
        items: [
          { id: 'ai-insights', label: t('ai_insights') || (isFa ? 'دستیار هوشمند HSE' : 'HSE AI Assistant'), icon: Sparkles, badge: 'AI' },
        ]
      },
      {
        label: isFa ? 'مدیریت و تنظیمات' : 'Administration & Settings',
        items: [
          { id: 'user-management', label: t('user_management') || (isFa ? 'مدیریت کاربران' : 'User Management'), icon: Users, roles: ['admin', 'developer'] },
          { id: 'organizations', label: t('organization_management') || (isFa ? 'مدیریت سازمان‌ها' : 'Organizations'), icon: Building2, roles: ['admin', 'developer'] },
          { id: 'permissions', label: isFa ? 'ماتریس دسترسی' : 'Permissions Matrix', icon: KeyRound, roles: ['admin', 'developer'] },
          { id: 'settings', label: t('settings') || (isFa ? 'تنظیمات سیستم' : 'System Settings'), icon: Settings },
        ]
      }
    ];
  }, [language, t]);

  const groups = customGroups || defaultGroups;

  // Navigation click handler
  const handleNavClick = (itemId: string) => {
    if (onTabChange) {
      onTabChange(itemId);
    }

    if (location.pathname === '/') {
      setSearchParams({ tab: itemId });
    } else {
      navigate(`/?tab=${itemId}`);
    }

    if (isMobile) {
      setOpenMobile(false);
    }
  };

  // Logout handler
  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      if (onLogout) {
        await onLogout();
      } else {
        await supabase.auth.signOut();
      }

      toast({
        title: language === 'fa' ? 'خروج از سیستم' : 'Logged out',
        description: language === 'fa' ? 'با موفقیت از سیستم خارج شدید' : 'You have been successfully logged out',
      });

      if (isMobile) {
        setOpenMobile(false);
      }
      navigate('/auth');
    } catch (err) {
      if (import.meta.env.DEV) console.error('Logout error:', err);
      toast({
        title: language === 'fa' ? 'خطا در خروج' : 'Logout Error',
        description: language === 'fa' ? 'خطایی هنگام خروج رخ داد' : 'An error occurred while logging out',
        variant: 'destructive'
      });
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Helper for role label translation
  const getRoleLabel = (role?: string | null) => {
    if (!role) return language === 'fa' ? 'کاربر' : 'User';
    const roleKey = `role.${role}`;
    const translated = t(roleKey);
    if (translated && translated !== roleKey) return translated;
    
    switch (role) {
      case 'admin':
        return language === 'fa' ? 'مدیر سیستم' : 'Administrator';
      case 'developer':
        return language === 'fa' ? 'توسعه‌دهنده' : 'Developer';
      case 'senior_manager':
        return language === 'fa' ? 'مدیر ارشد' : 'Senior Manager';
      case 'supervisor':
        return language === 'fa' ? 'سرپرست' : 'Supervisor';
      case 'safety_officer':
        return language === 'fa' ? 'کارشناس ایمنی' : 'Safety Officer';
      case 'medical_officer':
        return language === 'fa' ? 'پزشک کار' : 'Medical Officer';
      default:
        return language === 'fa' ? 'مشاهده‌کننده' : 'Viewer';
    }
  };

  // Extract initials for Avatar fallback
  const getUserInitials = (name?: string | null, email?: string | null) => {
    if (name && name.trim()) {
      const parts = name.trim().split(/\s+/);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
      }
      return name.slice(0, 2).toUpperCase();
    }
    if (email) {
      return email.slice(0, 2).toUpperCase();
    }
    return 'HS';
  };

  const resolvedSide = side || (language === 'fa' ? 'right' : 'left');

  return (
    <Sidebar
      id="application-sidebar"
      side={resolvedSide}
      collapsible="icon"
      className="border-sidebar-border shadow-soft transition-all duration-300"
      {...props}
    >
      {/* 1. Header: Branding & Title */}
      <SidebarHeader className="p-3 border-b border-sidebar-border/60">
        <div className="flex items-center gap-3 px-1 py-1 group-data-[collapsible=icon]:justify-center">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-primary via-indigo-600 to-pink-500 flex items-center justify-center text-white shadow-md flex-shrink-0 transition-transform hover:scale-105">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
            <div className="flex items-center gap-1.5">
              <h2 className="font-bold text-sm text-sidebar-foreground tracking-tight truncate">
                {language === 'fa' ? 'دانیال استیل' : 'Danial Steel'}
              </h2>
              <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 border-primary/30 text-primary font-mono">
                HSE
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              {language === 'fa' ? 'سامانه مدیریت ایمنی و بهداشت' : 'HSE Management System'}
            </p>
          </div>
        </div>
      </SidebarHeader>

      {/* 2. Content: Navigation Links */}
      <SidebarContent className="px-2 py-3 space-y-4">
        {groups.map((group, groupIdx) => {
          // Filter items by role if specified
          const filteredItems = group.items.filter((item) => {
            if (!item.roles || item.roles.length === 0) return true;
            if (!effectiveUser?.role) return false;
            return item.roles.includes(effectiveUser.role);
          });

          if (filteredItems.length === 0) return null;

          return (
            <SidebarGroup key={groupIdx} className="p-0">
              <SidebarGroupLabel className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-2 group-data-[collapsible=icon]:hidden">
                {group.label}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="space-y-0.5">
                  {filteredItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentTab === item.id;
                    return (
                      <SidebarMenuItem key={item.id}>
                        <SidebarMenuButton
                          id={`sidebar-nav-${item.id}`}
                          isActive={isActive}
                          onClick={() => handleNavClick(item.id)}
                          tooltip={item.label}
                          className={`w-full justify-start gap-3 rounded-lg font-medium text-sm transition-all duration-150 ${
                            isActive
                              ? 'bg-primary text-primary-foreground shadow-sm hover:bg-primary/95 hover:text-primary-foreground font-semibold'
                              : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                          }`}
                        >
                          <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-primary-foreground' : 'text-sidebar-foreground/70'}`} />
                          <span className="truncate flex-1 text-right">{item.label}</span>
                          {item.badge && (
                            <Badge
                              variant="secondary"
                              className={`text-[10px] px-1.5 py-0 h-4 group-data-[collapsible=icon]:hidden ${
                                isActive ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary'
                              }`}
                            >
                              {item.badge}
                            </Badge>
                          )}
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>

      <SidebarSeparator className="my-1" />

      {/* 3. Footer: User Profile Section & Logout Button */}
      <SidebarFooter className="p-2 space-y-2 border-t border-sidebar-border/60">
        {/* User Profile Section */}
        {effectiveUser ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                id="sidebar-user-profile-btn"
                variant="ghost"
                className="w-full h-auto p-2 justify-start gap-3 rounded-xl hover:bg-sidebar-accent text-sidebar-foreground transition-all group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1.5"
              >
                <div className="relative flex-shrink-0">
                  <Avatar className="w-8 h-8 border border-border shadow-xs">
                    {effectiveUser.avatarUrl && (
                      <AvatarImage src={effectiveUser.avatarUrl} alt={effectiveUser.name || 'User'} />
                    )}
                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                      {getUserInitials(effectiveUser.name, effectiveUser.email)}
                    </AvatarFallback>
                  </Avatar>
                  <span
                    className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-background"
                    title={language === 'fa' ? 'آنلاین' : 'Online'}
                  />
                </div>
                <div className="flex-1 min-w-0 text-right group-data-[collapsible=icon]:hidden">
                  <p className="text-xs font-semibold text-sidebar-foreground truncate leading-tight">
                    {effectiveUser.name || effectiveUser.email?.split('@')[0] || 'User'}
                  </p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <span className="text-[10px] text-muted-foreground truncate max-w-[110px]">
                      {getRoleLabel(effectiveUser.role)}
                    </span>
                  </div>
                </div>
                <ChevronsUpDown className="w-3.5 h-3.5 text-muted-foreground group-data-[collapsible=icon]:hidden" />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              side={resolvedSide === 'right' ? 'left' : 'right'}
              align="end"
              className="w-56 p-1.5 rounded-xl shadow-lg border-border"
            >
              <DropdownMenuLabel className="p-2">
                <p className="font-semibold text-sm truncate">{effectiveUser.name || 'User'}</p>
                <p className="text-xs text-muted-foreground truncate">{effectiveUser.email}</p>
                <div className="mt-2 flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px] font-normal">
                    {getRoleLabel(effectiveUser.role)}
                  </Badge>
                  {effectiveUser.department && (
                    <span className="text-[10px] text-muted-foreground">{effectiveUser.department}</span>
                  )}
                </div>
              </DropdownMenuLabel>

              <DropdownMenuSeparator />

              <DropdownMenuGroup>
                <DropdownMenuItem
                  onClick={() => handleNavClick('settings')}
                  className="gap-2 cursor-pointer text-xs"
                >
                  <Settings className="w-4 h-4" />
                  <span>{language === 'fa' ? 'تنظیمات حساب کاربری' : 'Account Settings'}</span>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={toggleTheme}
                  className="gap-2 cursor-pointer text-xs justify-between"
                >
                  <div className="flex items-center gap-2">
                    {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-indigo-400" />}
                    <span>{theme === 'dark' ? (language === 'fa' ? 'حالت روشن' : 'Light Mode') : (language === 'fa' ? 'حالت تیره' : 'Dark Mode')}</span>
                  </div>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={toggleLanguage}
                  className="gap-2 cursor-pointer text-xs justify-between"
                >
                  <div className="flex items-center gap-2">
                    <Languages className="w-4 h-4 text-primary" />
                    <span>{language === 'fa' ? 'English (EN)' : 'فارسی (FA)'}</span>
                  </div>
                  <Check className="w-3.5 h-3.5 text-muted-foreground opacity-60" />
                </DropdownMenuItem>
              </DropdownMenuGroup>

              <DropdownMenuSeparator />

              <DropdownMenuItem
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive cursor-pointer text-xs"
              >
                {isLoggingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                <span>{language === 'fa' ? 'خروج از سیستم' : 'Sign out'}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          /* Guest profile state */
          <div className="flex items-center gap-2 p-1.5 rounded-xl bg-muted/40 group-data-[collapsible=icon]:justify-center">
            <Avatar className="w-8 h-8 border border-border">
              <AvatarFallback className="bg-muted text-muted-foreground text-xs font-medium">
                <UserIcon className="w-4 h-4" />
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="text-xs font-semibold text-sidebar-foreground truncate">
                {language === 'fa' ? 'کاربر مهمان' : 'Guest User'}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                {language === 'fa' ? 'عدم احراز هویت' : 'Not logged in'}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigate('/auth');
                if (isMobile) setOpenMobile(false);
              }}
              className="h-7 text-xs px-2 group-data-[collapsible=icon]:hidden gap-1"
            >
              <LogIn className="w-3 h-3" />
              <span>{language === 'fa' ? 'ورود' : 'Login'}</span>
            </Button>
          </div>
        )}

        {/* Dedicated prominent Logout Button */}
        {effectiveUser && (
          <Button
            id="sidebar-logout-button"
            variant="outline"
            size="sm"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="w-full justify-start gap-2.5 h-9 rounded-lg text-xs font-medium text-destructive border-destructive/20 hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-all group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:h-8"
            title={language === 'fa' ? 'خروج از سیستم' : 'Logout'}
          >
            {isLoggingOut ? (
              <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
            ) : (
              <LogOut className="w-4 h-4 flex-shrink-0" />
            )}
            <span className="truncate group-data-[collapsible=icon]:hidden">
              {isLoggingOut 
                ? (language === 'fa' ? 'در حال خروج...' : 'Signing out...') 
                : (language === 'fa' ? 'خروج از حساب' : 'Logout')}
            </span>
          </Button>
        )}
      </SidebarFooter>

      {/* Resize/Collapse Rail */}
      <SidebarRail />
    </Sidebar>
  );
};

export default AppSidebar;
