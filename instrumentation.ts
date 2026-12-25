export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === 'phase-production-build' || process.env.DELIVERY_WORKER === 'off') return;
  const state=globalThis as typeof globalThis & { easySignDeliveryTimer?:ReturnType<typeof setInterval>; easySignDeliveryBusy?:boolean };
  if (state.easySignDeliveryTimer) return;
  const { runDeliveryWorker }=await import('./lib/delivery-worker');
  const tick=async()=>{
    if (state.easySignDeliveryBusy) return;
    state.easySignDeliveryBusy=true;
    try {await runDeliveryWorker();} catch { /* The durable queue will be retried on the next tick. */ }
    finally {state.easySignDeliveryBusy=false;}
  };
  state.easySignDeliveryTimer=setInterval(()=>void tick(),30000);
  state.easySignDeliveryTimer.unref();
  void tick();
}
