use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

const PNG_MAGIC: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];
static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);

/// Decodes a standard Base64 string (with optional `data:image/png;base64,` prefix and whitespace)
/// and verifies that the decoded payload begins with the 8-byte PNG file signature.
pub fn decode_png_base64(input: &str) -> Result<Vec<u8>, String> {
    let trimmed = input.trim();
    let payload = if let Some(rest) = trimmed.strip_prefix("data:") {
        match rest.find(";base64,") {
            Some(idx) => &rest[idx + 8..],
            None => return Err("Unsupported data URL format: expected base64 encoding".to_string()),
        }
    } else {
        trimmed
    };

    let bytes = decode_base64(payload)?;
    if bytes.len() < PNG_MAGIC.len() || bytes[..PNG_MAGIC.len()] != PNG_MAGIC {
        return Err("Decoded payload is not a valid PNG image".to_string());
    }
    Ok(bytes)
}

fn decode_base64_char(b: u8) -> Option<u8> {
    match b {
        b'A'..=b'Z' => Some(b - b'A'),
        b'a'..=b'z' => Some(b - b'a' + 26),
        b'0'..=b'9' => Some(b - b'0' + 52),
        b'+' => Some(62),
        b'/' => Some(63),
        _ => None,
    }
}

fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    let cleaned: Vec<u8> = input
        .bytes()
        .filter(|b| !b.is_ascii_whitespace())
        .collect();

    if cleaned.is_empty() {
        return Err("Base64 input is empty".to_string());
    }
    if cleaned.len() % 4 != 0 {
        return Err("Invalid base64 length".to_string());
    }

    let mut out = Vec::with_capacity((cleaned.len() / 4) * 3);
    for (chunk_idx, chunk) in cleaned.chunks_exact(4).enumerate() {
        let is_last = (chunk_idx + 1) * 4 == cleaned.len();
        let a = decode_base64_char(chunk[0]).ok_or_else(|| "Invalid base64 character".to_string())?;
        let b = decode_base64_char(chunk[1]).ok_or_else(|| "Invalid base64 character".to_string())?;

        if chunk[2] == b'=' {
            if !is_last || chunk[3] != b'=' {
                return Err("Invalid base64 padding".to_string());
            }
            out.push((a << 2) | (b >> 4));
            continue;
        }

        let c = decode_base64_char(chunk[2]).ok_or_else(|| "Invalid base64 character".to_string())?;
        if chunk[3] == b'=' {
            if !is_last {
                return Err("Invalid base64 padding".to_string());
            }
            out.push((a << 2) | (b >> 4));
            out.push((b << 4) | (c >> 2));
            continue;
        }

        let d = decode_base64_char(chunk[3]).ok_or_else(|| "Invalid base64 character".to_string())?;
        out.push((a << 2) | (b >> 4));
        out.push((b << 4) | (c >> 2));
        out.push((c << 6) | d);
    }

    Ok(out)
}

/// Sanitizes a suggested filename for the macOS Save dialog and ensures a `.png` extension.
pub fn sanitize_default_filename(raw: &str) -> String {
    let base = raw
        .chars()
        .filter(|c| !matches!(c, '/' | '\\' | ':' | '\0' | '\r' | '\n'))
        .collect::<String>();
    let trimmed = base.trim().trim_start_matches('.');
    if trimmed.is_empty() {
        return "unbloat-report.png".to_string();
    }
    ensure_png_extension_str(trimmed)
}

pub fn ensure_png_extension_str(path: &str) -> String {
    if path.to_ascii_lowercase().ends_with(".png") {
        path.to_string()
    } else {
        format!("{}.png", path)
    }
}

pub fn ensure_png_extension(path: &Path) -> PathBuf {
    let s = path.to_string_lossy();
    PathBuf::from(ensure_png_extension_str(&s))
}

fn is_osascript_user_cancel(stderr: &str) -> bool {
    stderr.contains("-128") || stderr.to_ascii_lowercase().contains("user canceled")
}

struct TempFileGuard(PathBuf);

impl Drop for TempFileGuard {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.0);
    }
}

fn unique_temp_png_path() -> PathBuf {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let seq = TEMP_COUNTER.fetch_add(1, Ordering::Relaxed);
    let pid = std::process::id();
    std::env::temp_dir().join(format!("unbloat-share-{}-{}-{}.png", pid, nanos, seq))
}

pub fn copy_png_to_clipboard(png_base64: &str) -> Result<(), String> {
    let bytes = decode_png_base64(png_base64)?;
    let tmp_path = unique_temp_png_path();
    fs::write(&tmp_path, &bytes)
        .map_err(|e| format!("Failed to write temporary PNG file: {}", e))?;
    let _guard = TempFileGuard(tmp_path.clone());

    let path_str = tmp_path.to_string_lossy().to_string();
    let output = Command::new("osascript")
        .args([
            "-e",
            "on run argv",
            "-e",
            "set the clipboard to (read (POSIX file (item 1 of argv)) as «class PNGf»)",
            "-e",
            "end run",
            "--",
            &path_str,
        ])
        .output()
        .map_err(|e| format!("Failed to invoke osascript for clipboard copy: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if stderr.is_empty() {
            "Failed to copy PNG to macOS clipboard".to_string()
        } else {
            format!("Clipboard copy failed: {}", stderr)
        });
    }

    Ok(())
}

pub fn save_png_file(png_base64: &str, default_name: &str) -> Result<Option<String>, String> {
    let bytes = decode_png_base64(png_base64)?;
    let safe_name = sanitize_default_filename(default_name);

    let output = Command::new("osascript")
        .args([
            "-e",
            "on run argv",
            "-e",
            "set defaultName to item 1 of argv",
            "-e",
            "set targetFile to choose file name default name defaultName default location (path to desktop folder)",
            "-e",
            "return POSIX path of targetFile",
            "-e",
            "end run",
            "--",
            &safe_name,
        ])
        .output()
        .map_err(|e| format!("Failed to open macOS Save dialog: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        if is_osascript_user_cancel(&stderr) {
            return Ok(None);
        }
        let msg = stderr.trim();
        return Err(if msg.is_empty() {
            "Save dialog failed".to_string()
        } else {
            format!("Save dialog failed: {}", msg)
        });
    }

    let chosen_raw = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if chosen_raw.is_empty() {
        return Ok(None);
    }

    let target = ensure_png_extension(Path::new(&chosen_raw));
    fs::write(&target, &bytes).map_err(|e| format!("Failed to save PNG file: {}", e))?;
    Ok(Some(target.to_string_lossy().to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    // Minimal valid 1x1 transparent PNG
    const TINY_PNG_B64: &str =
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

    #[test]
    fn decodes_valid_png_base64() {
        let decoded = decode_png_base64(TINY_PNG_B64).expect("should decode valid PNG");
        assert!(decoded.starts_with(&PNG_MAGIC));
        assert_eq!(decoded.len(), 68);
    }

    #[test]
    fn decodes_data_url_with_whitespace() {
        let wrapped = format!(
            "  data:image/png;base64,\n{}\n{}  ",
            &TINY_PNG_B64[..24],
            &TINY_PNG_B64[24..]
        );
        let decoded = decode_png_base64(&wrapped).expect("should decode data URL PNG");
        assert!(decoded.starts_with(&PNG_MAGIC));
        assert_eq!(decoded.len(), 68);
    }

    #[test]
    fn rejects_non_png_payload() {
        // "hello world" in base64
        let err = decode_png_base64("aGVsbG8gd29ybGQ=").unwrap_err();
        assert!(err.contains("PNG"));
    }

    #[test]
    fn rejects_malformed_base64() {
        assert!(decode_png_base64("").is_err());
        assert!(decode_png_base64("abc").is_err());
        assert!(decode_png_base64("!!!!").is_err());
        assert!(decode_png_base64("aa=a").is_err());
        assert!(decode_png_base64("a=aa").is_err());
    }

    #[test]
    fn sanitizes_default_filename() {
        assert_eq!(sanitize_default_filename("unbloat-scan"), "unbloat-scan.png");
        assert_eq!(sanitize_default_filename("unbloat-scan.png"), "unbloat-scan.png");
        assert_eq!(sanitize_default_filename("report.PNG"), "report.PNG");
        assert_eq!(sanitize_default_filename("../evil/name:test"), "evilnametest.png");
        assert_eq!(sanitize_default_filename("   ...  "), "unbloat-report.png");
    }

    #[test]
    fn ensures_png_extension_on_paths() {
        assert_eq!(
            ensure_png_extension(Path::new("/Users/test/Desktop/card")),
            PathBuf::from("/Users/test/Desktop/card.png")
        );
        assert_eq!(
            ensure_png_extension(Path::new("/Users/test/Desktop/card.png")),
            PathBuf::from("/Users/test/Desktop/card.png")
        );
        assert_eq!(
            ensure_png_extension(Path::new("/Users/test/Desktop/card.PNG")),
            PathBuf::from("/Users/test/Desktop/card.PNG")
        );
    }

    #[test]
    fn detects_osascript_cancel() {
        assert!(is_osascript_user_cancel("execution error: User canceled. (-128)"));
        assert!(is_osascript_user_cancel("(-128)"));
        assert!(!is_osascript_user_cancel("execution error: Disk full (-34)"));
    }
}
