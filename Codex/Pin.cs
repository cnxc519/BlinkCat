// The only target is a single Edge popup with a fresh title nonce.
// "on"/"off" are one-shot. "fit" accepts bounded sizes and shortcut configurations.
// No hooks or capture. With native watch enabled, check foreground Codex only.
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
class BlinkPin {
    delegate bool Visit(IntPtr h,IntPtr p);
    [StructLayout(LayoutKind.Sequential)] struct Rect { public int left,top,right,bottom; }
    [StructLayout(LayoutKind.Sequential)] struct Point { public int x,y; }
    [DllImport("user32.dll")] static extern bool EnumWindows(Visit visit,IntPtr p);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder b,int n);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder b,int n);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h,int index);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int cx,int cy,uint flags);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr mode);
    [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h,out Rect r);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h,out Rect r);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h,ref Point p);
    [DllImport("user32.dll")] static extern int SetWindowRgn(IntPtr h,IntPtr region,bool redraw);
    [DllImport("user32.dll")] static extern int GetWindowRgnBox(IntPtr h,out Rect r);
    [DllImport("gdi32.dll")] static extern IntPtr CreateRoundRectRgn(int left,int top,int right,int bottom,int dx,int dy);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr handle);
    static bool Top(IntPtr h){return (GetWindowLong(h,-20)&8)!=0;}
    static bool Match(IntPtr h,string token){
        try {
            if(!IsWindowVisible(h))return false;
            StringBuilder s=new StringBuilder(360);
            GetClassName(h,s,s.Capacity);if(s.ToString()!="Chrome_WidgetWin_1")return false;
            s.Clear();GetWindowText(h,s,s.Capacity);
            if(!s.ToString().Contains("Blink · 一瞬 ["+token+"]"))return false;
            uint pid;GetWindowThreadProcessId(h,out pid);
            using(Process p=Process.GetProcessById((int)pid)){
              return String.Equals(p.ProcessName,"msedge",StringComparison.OrdinalIgnoreCase);
            }
        }catch{return false;}
    }
    static IntPtr Find(string token){
        for(int i=0;i<16;i++){
            IntPtr target=IntPtr.Zero;int n=0;
            EnumWindows(delegate(IntPtr h,IntPtr p){
                if(Match(h,token)){n++;target=h;}
                return n<2;
            },IntPtr.Zero);
            if(n>1)return IntPtr.Zero;
            if(n==1&&Match(target,token))return target;
            Thread.Sleep(75);
        }
        return IntPtr.Zero;
    }
    static bool Same(IntPtr h,uint id){
        uint current;
        if(GetWindowThreadProcessId(h,out current)==0||id!=current)return false;
        StringBuilder s=new StringBuilder(360);
        GetWindowText(h,s,s.Capacity);
        return s.ToString().Contains("Blink · 一瞬");
    }
    static void Clear(IntPtr h){
        Rect r;
        if(GetWindowRgnBox(h,out r)!=0)SetWindowRgn(h,IntPtr.Zero,true);
    }
    // A viewport size and an Edge frame change can arrive in either order.
    // Keep the last good region until BOTH sizes agree. A resize is never
    // permission to expose the native caption.
    struct Bounds {
        public int width,height,x,y,cw,ch,dpi;
        public bool Read(IntPtr h){
            Rect w,c;Point p=new Point();
            if(!GetWindowRect(h,out w)||!GetClientRect(h,out c)||!ClientToScreen(h,ref p))return false;
            width=w.right-w.left;height=w.bottom-w.top;x=p.x-w.left;y=p.y-w.top;
            cw=c.right;ch=c.bottom;dpi=(int)GetDpiForWindow(h);
            return dpi>=72&&dpi<=576&&cw>0&&ch>0;
        }
    }
    // Single writer on the input thread. Edge can discard a custom region
    // immediately after SetWindowRgn. Never fight it in a timer or on focus.
    sealed class FrameGuard {
        readonly IntPtr h;
        readonly uint pid;
        Rect last;
        int diameter;
        bool attempted;
        public FrameGuard(IntPtr handle,uint owner){h=handle;pid=owner;}
        static bool Equal(Rect a,Rect b){
            return a.left==b.left&&a.top==b.top&&a.right==b.right&&a.bottom==b.bottom;
        }
        public void Hidden(){
            // Occlusion and tab visibility changes are not minimize/restore.
            if(IsIconic(h))attempted=false;
        }
        public bool Fit(int width,int height,bool folded){
            Bounds b=new Bounds();
            if(!Same(h,pid)||!Top(h)||IsIconic(h)||!IsWindowVisible(h)||!b.Read(h))return false;
            double k=b.dpi/96.0;
            int left=b.x,top=b.y+b.ch-height+1;
            if(Math.Abs(width-b.cw)>4||left<0||left>24*k||width<92*k||width>650*k||
               height<30*k||height>1100*k||top<15*k||top>68*k||top+height>b.height+2)return false;
            Rect r=new Rect{left=left,top=top,right=left+b.cw,bottom=Math.Min(top+height,b.height)};
            int d=folded?Math.Min((int)(56*k),height):(int)Math.Round(36*k);
            // Remember the attempt, not only the current Win32 region. The
            // window manager may remove it in the very next paint.
            if(attempted&&Equal(last,r)&&diameter==d)return true;
            Rect old;
            bool differentCorners=attempted&&diameter!=d;
            last=r;diameter=d;attempted=true;
            if(!differentCorners&&GetWindowRgnBox(h,out old)==3&&Equal(old,r))return true;
            IntPtr region=CreateRoundRectRgn(r.left,r.top,r.right+1,r.bottom+1,d,d);
            if(region==IntPtr.Zero)return false;
            // The one region change already refreshes the window. No extra
            // non-client invalidation or background redraw.
            if(SetWindowRgn(h,region,true)!=0)return true;
            DeleteObject(region);return false;
        }
    }
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    // Only return a title from a visible foreground Codex process, on a
    // watch request. No window text leaves the native host.
    static string CodexTitle(){
        try{
            IntPtr w=GetForegroundWindow();
            if(w==IntPtr.Zero||!IsWindowVisible(w)||IsIconic(w))return "-";
            uint pid;
            if(GetWindowThreadProcessId(w,out pid)==0)return "-";
            using(Process p=Process.GetProcessById((int)pid)){
                if(!String.Equals(p.ProcessName,"Codex",StringComparison.OrdinalIgnoreCase))return "-";
            }
            var text=new StringBuilder(240);
            if(GetWindowText(w,text,text.Capacity)<1||GetForegroundWindow()!=w)return "-";
            return Convert.ToBase64String(Encoding.UTF8.GetBytes(text.ToString()));
        }catch{return "-";}
    }
    static int Frame(IntPtr h){
        uint pid;GetWindowThreadProcessId(h,out pid);
        if(!Top(h))return 8;
        SetThreadDpiAwarenessContext(new IntPtr(-4));
        using(BlinkHotkeys keys=new BlinkHotkeys(h,pid,delegate{return Same(h,pid)&&Top(h);}))
        {
            FrameGuard guard=new FrameGuard(h,pid);
            Console.WriteLine("ready");
            string line;
            while((line=Console.ReadLine())!=null){
                if(line=="end")break;
                if(!Same(h,pid)||!Top(h))break;
                if(Regex.IsMatch(line,@"\AK [013] [0-7] [1-9][0-9]{0,6}\z")){
                    string[] cfg=line.Split(' ');
                    keys.Configure(int.Parse(cfg[1]),int.Parse(cfg[2]),int.Parse(cfg[3]));
                    continue;
                }
                if(line=="C"){Console.WriteLine("codex "+CodexTitle());continue;}
                if(line=="H"){guard.Hidden();continue;}
                if(!Regex.IsMatch(line,@"\A[0-9]{1,4} [0-9]{1,4} [01]\z"))return 8;
                string[] size=line.Split(' ');
                if(IsIconic(h)){guard.Hidden();continue;}
                if(guard.Fit(int.Parse(size[0]),int.Parse(size[1]),size[2]=="1"))Console.WriteLine("fit");
                else Console.WriteLine("skip");
            }
        }
        return 0;
    }
    static int Main(string[] a){
        if(a.Length!=2||!Regex.IsMatch(a[0],@"\A[a-f0-9]{24}\z")||(a[1]!="on"&&a[1]!="off"&&a[1]!="fit"))return 8;
        IntPtr h=Find(a[0]);if(h==IntPtr.Zero)return 12;
        try {
            if(a[1]=="fit")return Frame(h);
            bool top=a[1]=="on";
            // SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE | SWP_NOOWNERZORDER
            if(!SetWindowPos(h,new IntPtr(top?-1:-2),0,0,0,0,0x213))return 10;
            if(Top(h)!=top)return 11;
            if(!top)Clear(h);
            return 0;
        }catch{return 13;}
    }
}
