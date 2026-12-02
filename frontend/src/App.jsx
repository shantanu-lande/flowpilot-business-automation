import "./App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Home from "./pages/Home";
import PublicLayout from "./layouts/PublicLayout";
import AdminLayout from "./layouts/AdminLayout";
import Dashboard from "./pages/Dashboard";
import AdminLogin from "./pages/AdminLogin";
import NotFound from "./components/NotFound";
import Leads from "./pages/Leads";
import Assistant from "./pages/Assistant";
import Automations from "./pages/Automations";
import PublicLeads from "./pages/PublicLeads";
import WorkflowBuilder from "./pages/WorkflowBuilder";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route
            path="/assistant"
            element={
              <main className="public-service-main public-assistant-main">
                <Assistant isPublic />
              </main>
            }
          />
          <Route path="/leads" element={<PublicLeads />} />
          <Route path="/automation" element={<WorkflowBuilder />} />
        </Route>

        {/* Admin application */}
        <Route path="/admin/login" element={<AdminLogin />} />

        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="leads" element={<Leads />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="automations" element={<Automations />} />
        </Route>

        {/* Unknown routes */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
