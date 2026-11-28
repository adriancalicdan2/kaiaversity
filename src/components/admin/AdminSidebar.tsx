"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Users,
  Edit3,
  ClipboardList,
  GraduationCap,
  Target,
  Award,
  Calendar,
  Radio,
  Settings,
  Eye,
  LogOut
} from "lucide-react";

const NAV_SECTIONS = [
  {
    group: "Overview",
    items: [
      { href: "/admin/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    ],
  },
  {
    group: "Manage",
    items: [
      { href: "/admin/users",        icon: Users, label: "Users" },
      { href: "/admin/content",      icon: Edit3,  label: "Content" },
      { href: "/admin/submissions",  icon: ClipboardList, label: "Submissions" },
    ],
  },
  {
    group: "Campus",
    items: [
      { href: "/admin/courses",      icon: GraduationCap, label: "Courses" },
      { href: "/admin/quests",       icon: Target, label: "Quests" },
      { href: "/admin/achievements", icon: Award, label: "Achievements" },
    ],
  },
  {
    group: "Events",
    items: [
      { href: "/admin/events", icon: Calendar, label: "Events" },
      { href: "/admin/release", icon: Radio, label: "Latest Release" },
    ],
  },
];

const ROLE_COLOR: Record<string, string> = {
  ADMIN: "#f59e0b",
  PROFESSOR: "#8b5cf6",
  ZAIA: "#10b981",
};

interface Props {
  userName: string;
  userRole: string;
  userPoints: number;
}

export function AdminSidebar({ userName, userRole, userPoints }: Props) {
  const pathname = usePathname();

  return (
    <aside
      style={{
        width: 240,
        minHeight: "100vh",
        background: "linear-gradient(180deg, #0d0d1a 0%, #0a0a14 100%)",
        borderRight: "1px solid rgba(245,158,11,0.12)",
        display: "flex",
        flexDirection: "column",
        padding: "0 0 20px 0",
        position: "sticky",
        top: 0,
        height: "100vh",
        overflowY: "auto",
        flexShrink: 0,
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "20px 16px 16px",
          borderBottom: "1px solid rgba(245,158,11,0.1)",
          marginBottom: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              background: "linear-gradient(135deg, #f59e0b, #d97706)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#0A0A0F",
              flexShrink: 0,
            }}
          >
            <Settings size={18} />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: "white", lineHeight: 1.2 }}>
              {userName}
            </div>
            <span
              style={{
                fontSize: 9,
                fontWeight: 800,
                letterSpacing: "0.1em",
                color: ROLE_COLOR[userRole] ?? "#f59e0b",
                background: `${ROLE_COLOR[userRole] ?? "#f59e0b"}18`,
                padding: "2px 6px",
                borderRadius: 4,
              }}
            >
              {userRole}
            </span>
          </div>
        </div>
        <div
          style={{
            fontSize: 10,
            color: "#475569",
            background: "rgba(255,255,255,0.03)",
            borderRadius: 8,
            padding: "6px 10px",
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <span>Control Center</span>
          <span style={{ color: "#f59e0b" }}>{userPoints.toLocaleString()} pts</span>
        </div>
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, padding: "0 10px" }}>
        {NAV_SECTIONS.map((section) => {
          const visibleItems = section.items.filter((item) => {
            if (userRole === "PROFESSOR") {
              const forbidden = [
                "/admin/users",
                "/admin/quests",
                "/admin/achievements",
                "/admin/events",
                "/admin/release",
              ];
              return !forbidden.includes(item.href);
            }
            return true;
          });

          if (visibleItems.length === 0) return null;

          return (
            <div key={section.group} style={{ marginBottom: 16 }}>
              <div
                style={{
                  fontSize: 9,
                  fontWeight: 800,
                  letterSpacing: "0.12em",
                  color: "#334155",
                  padding: "4px 8px",
                  marginBottom: 4,
                  textTransform: "uppercase",
                }}
              >
                {section.group}
              </div>
              {visibleItems.map((item) => {
                const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "9px 10px",
                      borderRadius: 10,
                      textDecoration: "none",
                      fontSize: 13,
                      fontWeight: isActive ? 700 : 500,
                      color: isActive ? "#fff" : "#64748b",
                      background: isActive
                        ? "linear-gradient(90deg, rgba(245,158,11,0.15), rgba(245,158,11,0.06))"
                        : "transparent",
                      borderLeft: isActive ? "2px solid #f59e0b" : "2px solid transparent",
                      transition: "all 0.15s",
                      marginBottom: 2,
                    }}
                  >
                    <Icon size={15} style={{ opacity: isActive ? 1 : 0.7 }} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div
        style={{
          padding: "12px 10px 0",
          borderTop: "1px solid rgba(255,255,255,0.05)",
          display: "flex",
          flexDirection: "column",
          gap: 4,
        }}
      >
        <Link
          href="/dashboard?view=student"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 10px",
            borderRadius: 8,
            textDecoration: "none",
            fontSize: 12,
            color: "#475569",
            transition: "color 0.15s",
          }}
        >
          <Eye size={14} /> View as Student
        </Link>
        <button
          onClick={() => signOut({ callbackUrl: "/admissions" })}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 10px",
            borderRadius: 8,
            background: "none",
            border: "none",
            fontSize: 12,
            color: "#475569",
            cursor: "pointer",
            width: "100%",
            textAlign: "left",
          }}
        >
          <LogOut size={14} /> Sign Out
        </button>
      </div>
    </aside>
  );
}
