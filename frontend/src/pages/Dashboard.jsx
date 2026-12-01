
import {
  Users,
  UserPlus,
  TrendingUp,
  Workflow,
  ArrowUpRight,
  Clock,
  Activity,
} from "lucide-react";

const metrics = [
  {
    title: "Total Leads",
    value: "128",
    change: "Demo data",
    icon: Users,
    color: "blue",
  },
  {
    title: "New Enquiries",
    value: "24",
    change: "Demo data",
    icon: UserPlus,
    color: "purple",
  },
  {
    title: "Conversions",
    value: "18",
    change: "Demo data",
    icon: TrendingUp,
    color: "green",
  },
  {
    title: "Active Workflows",
    value: "12",
    change: "Demo data",
    icon: Workflow,
    color: "orange",
  },
];

function Dashboard() {
  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <span className="section-label">OVERVIEW</span>
          <h1>Dashboard</h1>
          <p>Welcome back! Here's what's happening with your business.</p>
        </div>

        <span className="dashboard-date">FlowPilot Workspace</span>
      </div>

      <div className="metrics-grid">
        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <div className="dashboard-metric" key={metric.title}>
              <div className="metric-top">
                <span>{metric.title}</span>
                <div className={`metric-icon ${metric.color}`}>
                  <Icon size={20} />
                </div>
              </div>

              <h2>{metric.value}</h2>

              <div className="metric-bottom">
                <span>{metric.change}</span>
                <ArrowUpRight size={15} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="dashboard-panels">
        <section className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h3>Lead activity</h3>
              <p>Recent customer enquiries</p>
            </div>
            <Users size={20} />
          </div>

          <div className="empty-state">
            <div className="empty-icon">
              <UserPlus size={25} />
            </div>
            <h4>No live leads yet</h4>
            <p>
              Customer enquiries will appear here once the backend
              is connected.
            </p>
          </div>
        </section>

        <section className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h3>Recent activity</h3>
              <p>Platform activity overview</p>
            </div>
            <Activity size={20} />
          </div>

          <div className="activity-empty">
            <Clock size={25} />
            <p>Activity history will appear here.</p>
          </div>
        </section>
      </div>

      <div className="dashboard-notice">
        <Activity size={18} />
        <div>
          <strong>Development environment</strong>
          <p>
            Dashboard figures are demonstration values. Real metrics,
            leads and activities will be loaded from our backend.
          </p>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
