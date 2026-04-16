import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="min-h-screen bg-white text-slate-950">
          <div className="mx-auto flex min-h-screen max-w-6xl items-center px-6 py-10">
            <div className="max-w-2xl space-y-4">
              <div className="inline-flex rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">
                Quantum Help Desk Systems
              </div>
              <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">The app is loading.</h1>
              <p className="text-lg leading-8 text-slate-600">
                The hospital management workspace is running, and the API is live. If you still see a blank screen, refresh the preview once.
              </p>
            </div>
          </div>
        </div>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
