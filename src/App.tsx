import { useState } from 'react';
import { Database, X } from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import AuthForm from './components/AuthForm';
import FarmerDashboard from './components/farmer/FarmerDashboard';
import TransporterDashboard from './components/transporter/TransporterDashboard';
import AdminDashboard from './components/admin/AdminDashboard';

function App() {
  const { user, profile, loading, isDemoMode } = useAuth();
  const [showConfigModal, setShowConfigModal] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block w-12 h-12 border-4 border-green-600 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    if (!user || !profile) {
      return <AuthForm />;
    }

    switch (profile.role) {
      case 'farmer':
        return <FarmerDashboard />;
      case 'transporter':
        return <TransporterDashboard />;
      case 'admin':
        return <AdminDashboard />;
      default:
        return <AuthForm />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Demo Mode Banner */}
      {isDemoMode && (
        <div className="bg-amber-600 text-white px-4 py-2.5 text-center text-xs sm:text-sm font-medium flex items-center justify-center gap-2 shadow-sm z-50 sticky top-0">
          <span>✨ Running in <strong>Demo Mode</strong> using local browser storage.</span>
          <button 
            onClick={() => setShowConfigModal(true)}
            className="underline hover:no-underline bg-white/10 hover:bg-white/20 transition-colors px-2.5 py-1 rounded font-semibold flex items-center gap-1 ml-2"
          >
            <Database className="w-3.5 h-3.5" />
            Connect Database
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {renderContent()}
      </div>

      {/* Database Connection Instructions Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-100">
            <div className="bg-gradient-to-r from-emerald-600 to-green-600 text-white p-6 relative">
              <button 
                onClick={() => setShowConfigModal(false)}
                className="absolute top-4 right-4 text-white/80 hover:text-white hover:bg-white/10 p-1.5 rounded-full transition-colors"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-3">
                <div className="bg-white/20 p-2.5 rounded-xl">
                  <Database className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-xl font-bold">Connect Your Database</h3>
                  <p className="text-sm text-emerald-100 mt-0.5">Transition from demo to production</p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto text-sm text-gray-600">
              <p className="text-gray-700">
                AgriLink currently runs in <strong>Demo Mode</strong> using your browser's local web storage. To connect to a live Supabase database and persist data in the cloud, follow these steps:
              </p>

              <div className="space-y-3.5 mt-2">
                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center flex-shrink-0 mt-0.5 text-xs">1</div>
                  <div>
                    <h4 className="font-bold text-gray-950">Create a Supabase Project</h4>
                    <p className="text-xs text-gray-600 mt-0.5">Sign up at <a href="https://supabase.com" target="_blank" rel="noopener noreferrer" className="text-emerald-600 hover:underline font-semibold">supabase.com</a> and create a new database project.</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center flex-shrink-0 mt-0.5 text-xs">2</div>
                  <div>
                    <h4 className="font-bold text-gray-950">Initialize the Schema</h4>
                    <p className="text-xs text-gray-600 mt-0.5">
                      Go to the <strong>SQL Editor</strong> in your Supabase dashboard, paste the contents of the schema file:
                      <br />
                      <code className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-800 text-[11px] font-mono break-all inline-block mt-1">supabase/migrations/20251111031525_create_agrilink_schema.sql</code>
                      <br />
                      and click <strong>Run</strong> to set up tables, roles, and RLS policies.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center flex-shrink-0 mt-0.5 text-xs">3</div>
                  <div>
                    <h4 className="font-bold text-gray-950">Configure Environment Variables</h4>
                    <p className="text-xs text-gray-600 mt-0.5">
                      Create a <code className="bg-gray-100 px-1 py-0.5 rounded font-mono text-gray-800 text-[11px]">.env</code> file in the project root directory and add your keys:
                    </p>
                    <pre className="bg-gray-900 text-gray-100 p-3 rounded-lg text-[11px] font-mono mt-1.5 overflow-x-auto whitespace-pre-wrap select-all leading-relaxed">
{`VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key`}
                    </pre>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center flex-shrink-0 mt-0.5 text-xs">4</div>
                  <div>
                    <h4 className="font-bold text-gray-950">Restart Local Server</h4>
                    <p className="text-xs text-gray-600 mt-0.5">Restart your development server. The application will automatically detect the variables and connect to your live database.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 px-6 py-4 flex justify-end border-t border-gray-100">
              <button 
                onClick={() => setShowConfigModal(false)}
                className="bg-gray-900 hover:bg-gray-850 text-white px-5 py-2 rounded-lg font-semibold transition-colors shadow-sm text-sm"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
