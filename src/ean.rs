//! Decode scans in either direction. Ratios reset at each digit to tolerate perspective.
const L: [[usize; 4]; 10] = [
    [3, 2, 1, 1],
    [2, 2, 2, 1],
    [2, 1, 2, 2],
    [1, 4, 1, 1],
    [1, 1, 3, 2],
    [1, 2, 3, 1],
    [1, 1, 1, 4],
    [1, 3, 1, 2],
    [1, 2, 1, 3],
    [3, 1, 1, 2],
];
const PARITY: [u8; 10] = [0, 11, 13, 14, 19, 25, 28, 21, 22, 26];
pub fn valid(s: &str) -> bool {
    matches!(s.len(), 8 | 12 | 13)
        && s.bytes().all(|x| x.is_ascii_digit())
        && s.bytes()
            .rev()
            .enumerate()
            .map(|(i, b)| (b - b'0') as usize * if i % 2 == 1 { 3 } else { 1 })
            .sum::<usize>()
            % 10
            == 0
}
pub fn bars(s: &str) -> Vec<usize> {
    let mut v = vec![1; 3];
    let n = if s.len() == 8 { 4 } else { 6 };
    let p = if s.len() == 13 {
        PARITY[(s.as_bytes()[0] - 48) as usize]
    } else {
        0
    };
    for (i, d) in s[s.len() - 2 * n..].bytes().enumerate() {
        if i == n {
            v.extend([1; 5])
        }
        let mut g = L[(d - 48) as usize];
        if i < n && p & (1 << (n - 1 - i)) != 0 {
            g.reverse()
        }
        v.extend(g)
    }
    v.extend([1; 3]);
    v
}
fn read(a: &[usize], n: usize) -> Option<String> {
    let mut s = String::new();
    let mut p = 0;
    for g in [&a[..3], &a[n * 4 + 3..n * 4 + 8], &a[a.len() - 3..]] {
        if g.iter().max()? > &(g.iter().min()? * 3) {
            return None;
        }
    }
    for j in 0..2 * n {
        let off = 3 + j * 4 + if j >= n { 5 } else { 0 };
        let t = &a[off..off + 4];
        let sum = t.iter().sum::<usize>();
        let mut pat = [0; 4];
        for k in 0..4 {
            pat[k] = (t[k] * 7 + sum / 2) / sum;
        }
        let mut d = L.iter().position(|x| x == &pat);
        if j < n {
            p <<= 1;
            if d.is_none() && n == 6 {
                pat.reverse();
                p |= 1;
                d = L.iter().position(|x| x == &pat)
            }
        }
        s.push((48 + d? as u8) as char);
    }
    if n == 6 {
        s.insert(0, (48 + PARITY.iter().position(|&x| x == p)? as u8) as char)
    }
    valid(&s).then_some(s)
}
fn line(l: &[u8]) -> Option<String> {
    let min = *l.iter().min()? as usize;
    let max = *l.iter().max()? as usize;
    if max - min < 18 {
        return None;
    }
    let mut runs = Vec::<usize>::new();
    let mut dark = false;
    let mut count = 0;
    for &v in l {
        let d = (v as usize) < (min + max) / 2;
        if d != dark {
            runs.push(count);
            count = 0;
            dark = d
        }
        count += 1
    }
    runs.push(count);
    if dark {
        runs.push(0)
    }
    for _ in 0..2 {
        for n in [6, 4] {
            let len = 8 * n + 11;
            for a in runs.windows(len + 2).step_by(2) {
                if a[0] >= a[1] * 2 && a[len + 1] >= a[len] * 2 {
                    if let Some(s) = read(&a[1..=len], n) {
                        return Some(s);
                    }
                }
            }
        }
        runs.reverse();
    }
    None
}
pub fn scan(w: usize, h: usize, px: &[u8]) -> Option<String> {
    if w == 0 || h == 0 || px.len() != w * h {
        return None;
    }
    for i in [10, 9, 11, 8, 12, 7, 13, 6, 14, 5, 15, 4, 16, 3, 17, 2, 18] {
        let y = h * i / 20;
        let x = w * i / 20;
        if let Some(s) = line(&px[w * y..w * (y + 1)]) {
            return Some(s);
        }
        let col = px[x..].iter().step_by(w).copied().collect::<Vec<_>>();
        if let Some(s) = line(&col) {
            return Some(s);
        }
    }
    None
}
#[test]
fn reads() {
    for s in ["0099482490133", "4006381333931", "96385074", "036000291452"] {
        assert!(valid(s));
        let mut px = vec![234; 48];
        for (i, width) in bars(s).iter().enumerate() {
            px.extend(vec![if i % 2 == 0 { 9 } else { 240 }; width * 3])
        }
        px.extend(vec![228; 40]);
        let code = if s.len() == 12 {
            format!("0{s}")
        } else {
            s.into()
        };
        assert_eq!(scan(px.len(), 1, &px), Some(code.clone()));
        px.reverse();
        assert_eq!(scan(1, px.len(), &px), Some(code))
    }
    assert!(!valid("0099482490134"));
    assert_eq!(line(&[42; 200]), None);
}
