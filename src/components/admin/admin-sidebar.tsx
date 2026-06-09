import { Link, useRouterState } from "@tanstack/react-router";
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
} from "lucide-react";

const NAV = [
  { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/approvals", label: "Phê duyệt yêu cầu", icon: CheckSquare },
  { to: "/admin/calendar", label: "Lịch xe", icon: CalendarDays },
  { to: "/admin/bookings", label: "Yêu cầu đặt xe", icon: FileText },
  { to: "/admin/vehicles", label: "Quản lý xe", icon: Car },
  { to: "/admin/drivers", label: "Quản lý lái xe", icon: UserCog },
  { to: "/admin/departments", label: "Phòng ban", icon: Building2 },
  { to: "/admin/users", label: "Người dùng", icon: Users },
  { to: "/admin/approvers", label: "Người phê duyệt", icon: ShieldCheck },
  { to: "/admin/reports", label: "Báo cáo", icon: BarChart3 },
  { to: "/admin/audit-log", label: "Nhật ký hệ thống", icon: History },
  { to: "/admin/settings", label: "Cấu hình", icon: Settings },
] as const;

export function AdminSidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>VietinBank BHY</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map((item) => (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton asChild isActive={pathname === item.to || pathname.startsWith(item.to + "/")}>
                    <Link to={item.to} className="flex items-center gap-2">
                      <item.icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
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
