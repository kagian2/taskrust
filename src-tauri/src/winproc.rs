//! Native Windows process actions that sysinfo doesn't cover: suspend/resume,
//! priority class and CPU affinity. Isolated so it's the only unsafe surface.

#[cfg(windows)]
mod imp {
    use windows::core::{s, w, PCSTR};
    use windows::Win32::Foundation::{CloseHandle, FALSE, HANDLE};
    use windows::Win32::System::LibraryLoader::{GetModuleHandleW, GetProcAddress};
    use windows::Win32::System::Threading::{
        OpenProcess, SetPriorityClass, SetProcessAffinityMask, ABOVE_NORMAL_PRIORITY_CLASS,
        BELOW_NORMAL_PRIORITY_CLASS, HIGH_PRIORITY_CLASS, IDLE_PRIORITY_CLASS, NORMAL_PRIORITY_CLASS,
        PROCESS_ACCESS_RIGHTS, PROCESS_CREATION_FLAGS, PROCESS_SET_INFORMATION,
        PROCESS_SUSPEND_RESUME, REALTIME_PRIORITY_CLASS,
    };

    type NtProc = unsafe extern "system" fn(HANDLE) -> i32;

    unsafe fn ntdll_fn(name: PCSTR) -> Option<NtProc> {
        let h = GetModuleHandleW(w!("ntdll.dll")).ok()?;
        let p = GetProcAddress(h, name)?;
        Some(std::mem::transmute::<_, NtProc>(p))
    }

    fn open(pid: u32, access: PROCESS_ACCESS_RIGHTS) -> Option<HANDLE> {
        unsafe { OpenProcess(access, FALSE, pid).ok() }
    }

    fn nt_action(pid: u32, name: PCSTR) -> bool {
        unsafe {
            let Some(f) = ntdll_fn(name) else { return false };
            let Some(h) = open(pid, PROCESS_SUSPEND_RESUME) else { return false };
            let status = f(h);
            let _ = CloseHandle(h);
            status >= 0
        }
    }

    pub fn suspend(pid: u32) -> bool {
        nt_action(pid, s!("NtSuspendProcess"))
    }

    pub fn resume(pid: u32) -> bool {
        nt_action(pid, s!("NtResumeProcess"))
    }

    pub fn set_priority(pid: u32, class: &str) -> bool {
        let pc: PROCESS_CREATION_FLAGS = match class {
            "idle" => IDLE_PRIORITY_CLASS,
            "below" => BELOW_NORMAL_PRIORITY_CLASS,
            "normal" => NORMAL_PRIORITY_CLASS,
            "above" => ABOVE_NORMAL_PRIORITY_CLASS,
            "high" => HIGH_PRIORITY_CLASS,
            "realtime" => REALTIME_PRIORITY_CLASS,
            _ => NORMAL_PRIORITY_CLASS,
        };
        unsafe {
            let Some(h) = open(pid, PROCESS_SET_INFORMATION) else { return false };
            let ok = SetPriorityClass(h, pc).is_ok();
            let _ = CloseHandle(h);
            ok
        }
    }

    pub fn set_affinity(pid: u32, mask: u64) -> bool {
        if mask == 0 {
            return false;
        }
        unsafe {
            let Some(h) = open(pid, PROCESS_SET_INFORMATION) else { return false };
            let ok = SetProcessAffinityMask(h, mask as usize).is_ok();
            let _ = CloseHandle(h);
            ok
        }
    }
}

#[cfg(not(windows))]
mod imp {
    pub fn suspend(_pid: u32) -> bool { false }
    pub fn resume(_pid: u32) -> bool { false }
    pub fn set_priority(_pid: u32, _class: &str) -> bool { false }
    pub fn set_affinity(_pid: u32, _mask: u64) -> bool { false }
}

pub use imp::{resume, set_affinity, set_priority, suspend};
