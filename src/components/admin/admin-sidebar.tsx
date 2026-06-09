import { Link, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  FileText,
  Car,
  UserCog,
  Building2,
  Users,
  ShieldCheck,
  BarChart3,
  History,
  Settings,
  Home,
  RouteIcon,
} from "lucide-react";

const APPROVER_ROLES = ["admin", "super_admin", "approver", "approver_level_1", "approver_level_2"];
const ADMIN_ROLES = ["admin", "super_admin"];
const REPORT_ROLES = [...APPROVER_ROLES];

const NAV_ALL = [
  { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: [] as string[] },
  { to: "/admin/approvals", label: "Phê duyệt yêu cầu", icon: CheckSquare, roles: APPROVER_ROLES },
  { to: "/admin/calendar", label: "Lịch xe", icon: CalendarDays, roles: [] as string[] },
  { to: "/admin/bookings", label: "Yêu cầu đặt xe", icon: FileText, roles: APPROVER_ROLES },
  { to: "/admin/vehicles", label: "Quản lý xe", icon: Car, roles: ADMIN_ROLES },
  { to: "/admin/drivers", label: "Quản lý lái xe", icon: UserCog, roles: ADMIN_ROLES },
  { to: "/admin/departments", label: "Phòng ban", icon: Building2, roles: ADMIN_ROLES },
  { to: "/admin/users", label: "Người dùng", icon: Users, roles: ADMIN_ROLES },
  { to: "/admin/approvers", label: "Người phê duyệt", icon: ShieldCheck, roles: ADMIN_ROLES },
  { to: "/admin/reports", label: "Báo cáo", icon: BarChart3, roles: REPORT_ROLES },
  { to: "/admin/audit-log", label: "Nhật ký hệ thống", icon: History, roles: ADMIN_ROLES },
  { to: "/admin/settings", label: "Cấu hình", icon: Settings, roles: [] as string[] },
] as const;

export function AdminSidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { roles, isDriver, isAdmin, isApprover } = useAuth();

  const isPureDriver = isDriver && !isAdmin && !isApprover;

  const visibleNav = NAV_ALL.filter((item) => {
    if (item.roles.length === 0) return true;
    return item.roles.some((r) => roles.includes(r as never));
  });

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>VietinBank BHY</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {visibleNav.map((item) => (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton asChild isActive={pathname === item.to || pathname.startsWith(item.to + "/")}>
                    <Link to={item.to} className="flex items-center gap-2">
                      <item.icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {isPureDriver && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={pathname === "/driver/schedule"}>
                    <Link to="/driver/schedule" className="flex items-center gap-2">
                      <RouteIcon className="w-4 h-4" />
                      <span>Lịch công tác</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link to="/" className="flex items-center gap-2 text-muted-foreground">
                    <Home className="w-4 h-4" /> <span>Trang chủ</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
