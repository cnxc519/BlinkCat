// One Windows hotkey queue, alive only for the matched, topmost Blink popup.
// RegisterHotKey delivers the declared chords only. This helper has no hooks.
using System;
using System.Runtime.InteropServices;
using System.Threading;

sealed class BlinkHotkeys : IDisposable {
    const uint WM_HOTKEY=0x312, APPLY=0x8000+71, WM_QUIT=18, NOREPEAT=0x4000;
    const int BaseId=0x4b00;
    [StructLayout(LayoutKind.Sequential)]
    struct Msg {public IntPtr hwnd;public uint id;public IntPtr wParam,lParam;public uint time;public int x,y;public uint padding;}
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr w,int id,uint mod,uint key);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr w,int id);
    [DllImport("user32.dll")] static extern bool PeekMessage(out Msg msg,IntPtr w,uint min,uint max,uint flags);
    [DllImport("user32.dll")] static extern int GetMessage(out Msg msg,IntPtr w,uint min,uint max);
    [DllImport("user32.dll")] static extern bool PostThreadMessage(uint id,uint msg,IntPtr w,IntPtr l);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h,int how);
    [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(uint pid);
    readonly IntPtr target;
    readonly uint owner;
    readonly Func<bool> valid;
    readonly ManualResetEvent ready=new ManualResetEvent(false);
    readonly Thread thread;
    uint tid;
    int mask,mod,epoch;
    // Low byte: wake + top row. High byte: matching numeric keypad rows.
    // Bit 8 is unused. Slots 16..18 are NumPad -, +, and 0. No arrow keys.
    static uint Key(int m,int i){
        if(i==0)return m==1?0x77u:32u;
        if(i==16)return 0x6du;
        if(i==17)return 0x6bu;
        if(i==18)return 0x60u;
        return (uint)((i>=9?0x60:0x30)+(i&7));
    }
    static uint Mods(int m,int i){return m==1&&i==0?0u:(uint)m;}
    public BlinkHotkeys(IntPtr window,uint pid,Func<bool> allowed) {
        target=window;owner=pid;valid=allowed;
        thread=new Thread(Run);thread.IsBackground=true;thread.Start();
        ready.WaitOne(1200);
    }
    public void Configure(int modifiers,int count,int revision){
        if((modifiers!=0&&modifiers!=3&&modifiers!=1)||count<0||count>7||revision<1||revision>9999999)return;
        if(!PostThreadMessage(tid,APPLY,new IntPtr(modifiers*16+count),new IntPtr(revision)))
            Console.WriteLine("keys "+revision+" 0");
    }
    void Adjust(int m,int n){
        for(int i=0;i<=18;i++){
            if(i==8)continue;
            int bit=1<<i,row=i>=16?0:i&7;
            if((mask&bit)!=0&&(mod!=m||row>n||m==0)){
                UnregisterHotKey(IntPtr.Zero,BaseId+i);mask&=~bit;
            }
            if(row<=n&&m!=0&&(mask&bit)==0&&RegisterHotKey(IntPtr.Zero,BaseId+i,NOREPEAT|Mods(m,i),Key(m,i)))mask|=bit;
        }
        mod=m;
    }
    void Run(){
        try{
            Msg msg;
            PeekMessage(out msg,IntPtr.Zero,0,0,0);
            tid=GetCurrentThreadId();ready.Set();
            while(GetMessage(out msg,IntPtr.Zero,0,0)>0){
                if(msg.id==APPLY){
                    int a=msg.wParam.ToInt32(),m=a/16,n=a%16;
                    int revision=msg.lParam.ToInt32();
                    if((m!=0&&m!=3&&m!=1)||n<0||n>7||revision<1||revision>9999999)continue;
                    if(!valid())break;
                    epoch=revision;Adjust(m,n);
                    Console.WriteLine("keys "+epoch+" "+mask);
                }else if(msg.id==WM_HOTKEY){
                    int i=msg.wParam.ToInt32()-BaseId;
                    uint lp=unchecked((uint)msg.lParam.ToInt64());
                    if(i<0||i>18||i==8||(mask&(1<<i))==0||(lp&15)!=Mods(mod,i)||(lp>>16)!=Key(mod,i))continue;
                    if(unchecked((uint)Environment.TickCount-msg.time)>1200)continue;
                    if(!valid())break;
                    if(i==0&&mod!=1){
                        if(IsIconic(target))ShowWindowAsync(target,9);
                        SetForegroundWindow(target);
                    }else{
                        // Direct shortcuts leave even a minimized Blink window in place.
                        AllowSetForegroundWindow(owner);
                    }
                    Console.WriteLine("key "+epoch+" "+i);
                }
            }
        }catch(Exception){try{Console.WriteLine("keys "+epoch+" 0");}catch{}}
        finally{Adjust(0,0);}
    }
    public void Dispose(){
        if(tid!=0)PostThreadMessage(tid,WM_QUIT,IntPtr.Zero,IntPtr.Zero);
        thread.Join(600);ready.Dispose();
    }
}
