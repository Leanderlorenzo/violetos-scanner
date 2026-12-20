mod ean;
mod product;
mod ui;
use product::*;
use std::sync::{
    atomic::Ordering,
    mpsc::{sync_channel, Receiver},
};
use ui::*;
struct Scanner {
    food: Option<Product>,
    code: String,
    note: &'static str,
    camera: bool,
    pad: bool,
    portion: bool,
    page: usize,
    frame: Vec<u8>,
    stop: Stop,
    rx: Option<Receiver<Message>>,
}
impl Scanner {
    fn new() -> Self {
        Self {
            food: Some(Product::demo()),
            code: SAMPLE.into(),
            note: "Offline sample",
            camera: false,
            pad: false,
            portion: true,
            page: 0,
            frame: vec![],
            stop: Stop::default(),
            rx: None,
        }
    }
    fn cancel(&mut self) {
        self.stop.store(true, Ordering::Relaxed);
        self.stop = Stop::default();
        self.rx = None;
        self.frame.clear();
        self.camera = false;
    }
    fn start(&mut self, camera: bool) {
        self.cancel();
        self.pad = false;
        self.page = 0;
        self.camera = camera;
        self.food = None;
        if camera {
            self.code.clear();
            self.note = "Center the barcode inside the frame"
        } else {
            if !ean::valid(&self.code) {
                self.pad = true;
                self.note = "Check the barcode digits";
                return;
            }
            if self.code == SAMPLE || self.code == &SAMPLE[1..] {
                *self = Self::new();
                return;
            }
            self.note = "Searching Open Food Facts…"
        }
        let (tx, rx) = sync_channel(1);
        self.rx = Some(rx);
        let stop = self.stop.clone();
        let code = self.code.clone();
        std::thread::spawn(move || {
            let result = if camera {
                capture(&tx, stop)
            } else {
                search(code, stop).map(|p| {
                    let _ = tx.send(Message::Product(p));
                })
            };
            if let Err(e) = result {
                let _ = tx.send(Message::Error(e));
            }
        });
    }
}
fn wrap(s: &str) -> Vec<String> {
    let mut a = vec![];
    let mut line = String::new();
    for ch in s.chars() {
        if line.chars().count() >= 34 {
            let i = line.rfind(' ').filter(|&i| i >= 20).unwrap_or(line.len());
            a.push(line[..i].to_string());
            line = line[i..].trim().into()
        }
        line.push(ch)
    }
    a.push(line);
    a
}
impl App for Scanner {
    fn interval(&self) -> u64 {
        if self.rx.is_some() {
            50
        } else {
            650
        }
    }
    fn blur(&mut self) {
        if self.camera && !self.frame.is_empty() {
            self.cancel();
            self.note = "Scan paused"
        }
    }
    fn tick(&mut self, _dt: f32) -> bool {
        let Some(m) = self.rx.as_ref().and_then(|r| r.try_recv().ok()) else {
            return false;
        };
        match m {
            Message::Image(p) => self.frame = p,
            Message::Error(s) => {
                self.cancel();
                self.note = s
            }
            Message::Code(s) => {
                self.code = s;
                self.start(false)
            }
            Message::Product(p) => {
                self.cancel();
                self.food = Some(p);
                self.note = "Open Food Facts"
            }
        }
        true
    }
    fn input(&mut self, k: u16, x: i32, y: i32) {
        if k != DOWN {
            return;
        }
        if hit(x, y, 516, 85, 186, 90) {
            self.cancel();
            *self = Self::new();
            return;
        }
        if hit(x, y, 20, 1360, 324, 105) {
            if self.camera {
                self.cancel();
                self.note = "Scan paused"
            } else {
                self.start(true)
            }
            return;
        }
        if hit(x, y, 359, 1360, 343, 105) {
            if self.pad {
                self.start(false)
            } else {
                self.cancel();
                self.food = None;
                self.pad = true;
                self.code.clear();
                self.note = "Enter 8, 12 or 13 digits"
            }
            return;
        }
        if self.pad {
            for i in 0..12 {
                if hit(x, y, 22 + (i % 3) * 229, 710 + (i / 3) * 148, 213, 132) {
                    self.note = "Enter 8, 12 or 13 digits";
                    match i {
                        9 => self.code.clear(),
                        11 => {
                            self.code.pop();
                        }
                        _ if self.code.len() < 13 => {
                            self.code.push((48 + ((i + 1) % 11) as u8) as char)
                        }
                        _ => (),
                    }
                }
            }
            return;
        }
        if let Some(food) = &self.food {
            if self.page > 0 {
                if hit(x, y, 20, 1198, 680, 106) {
                    self.page = if x < 360 || self.page * 10 >= wrap(&food.ingredients).len() {
                        0
                    } else {
                        self.page + 1
                    }
                }
            } else if (720..835).contains(&y) {
                self.portion = x < 540
            } else if (1124..1315).contains(&y) {
                self.page = 1
            }
        }
    }
    fn draw(&self, c: &mut Canvas, f: &Fonts) {
        rect(c, 0, 0, 720, 1600, WHITE);
        center(c, f, "Scanner", 360, 146, 42, INK);
        key(c, f, "Sample", 516, 85, 186, 90, PAPER, INK);
        rr(c, 20, 197, 680, 344, 36, 0xff583155);
        if !self.frame.is_empty() {
            for (i, &l) in self.frame.iter().enumerate() {
                rect(
                    c,
                    20 + (i % 340) as i32 * 2,
                    209 + (i / 340) as i32 * 2,
                    2,
                    2,
                    rgb(l, l, l),
                )
            }
        } else if ean::valid(&self.code) {
            let a = ean::bars(&self.code);
            let mut x = 360 - a.iter().sum::<usize>() as i32 * 2;
            rr(c, x - 36, 236, 2 * (360 - x) + 72, 260, 12, WHITE);
            for (i, b) in a.iter().enumerate() {
                if i % 2 == 0 {
                    rect(c, x, 261, *b as i32 * 4, 160, INK)
                }
                x += *b as i32 * 4
            }
            center(c, f, &self.code, 360, 470, 32, INK)
        } else {
            center(
                c,
                f,
                if self.code.is_empty() {
                    "Scan a barcode"
                } else {
                    &self.code
                },
                360,
                391,
                48,
                WHITE,
            )
        }
        for (x, a) in [(77, 1), (643, -1)] {
            for (y, b) in [(224, 1), (509, -1)] {
                line(c, x, y, x + 50 * a, y, 7, WHITE);
                line(c, x, y, x, y + 44 * b, 7, WHITE)
            }
        }
        center(c, f, self.note, 360, 593, 30, GRAY);
        if let Some(p) = &self.food {
            if self.page > 0 {
                label(c, f, "Ingredients", 32, 690, 45, INK);
                let lines = wrap(&p.ingredients);
                for (i, t) in lines.iter().skip((self.page - 1) * 10).take(10).enumerate() {
                    label(c, f, t, 32, 747 + i as i32 * 43, 29, INK)
                }
                key(c, f, "Back", 20, 1198, 325, 106, PAPER, INK);
                if lines.len() > 10 * self.page {
                    key(c, f, "More", 373, 1198, 325, 106, INK, WHITE)
                }
            } else {
                label(c, f, &short(&p.name, 24), 32, 661, 44, INK);
                label(c, f, &short(&p.brand, 36), 33, 706, 29, GRAY);
                label(c, f, "Nutrition", 34, 794, 35, INK);
                for (i, s) in [format!("{} g", p.serving), "100 g".into()]
                    .iter()
                    .enumerate()
                {
                    if i == 0 && p.serving == 100.0 {
                        continue;
                    }
                    let on = if i == 0 {
                        self.portion
                    } else {
                        !self.portion || p.serving == 100.0
                    };
                    key(
                        c,
                        f,
                        s,
                        365 + i as i32 * 168,
                        735,
                        159,
                        88,
                        if on { INK } else { PAPER },
                        if on { WHITE } else { INK },
                    )
                }
                for (i, name) in ["Calories", "Sugars", "Protein", "Carbs", "Fat", "Saturated"]
                    .iter()
                    .enumerate()
                {
                    let x = 20 + (i as i32 % 3) * 230;
                    let y = 842 + (i as i32 / 3) * 138;
                    rr(
                        c,
                        x,
                        y,
                        218,
                        126,
                        28,
                        if i == 0 { 0xffffc84d } else { PAPER },
                    );
                    center(c, f, name, x + 109, y + 42, 26, INK);
                    let amount = p.nutrients[i]
                        .map(|v| {
                            let t = v * if self.portion { p.serving / 100.0 } else { 1.0 };
                            let txt = format!("{t:.1}");
                            format!(
                                "{} {}",
                                txt.trim_end_matches(".0"),
                                if i == 0 { "kcal" } else { "g" }
                            )
                        })
                        .unwrap_or("—".into());
                    center(c, f, &amount, x + 109, y + 99, 32, INK)
                }
                rr(c, 20, 1132, 680, 174, 26, PAPER);
                label(c, f, "Ingredients & additives   ›", 38, 1181, 33, INK);
                for (i, l) in wrap(&p.additives).iter().take(2).enumerate() {
                    label(c, f, l, 38, 1230 + i as i32 * 36, 27, GRAY)
                }
            }
        } else if self.pad {
            for (i, s) in [
                "1", "2", "3", "4", "5", "6", "7", "8", "9", "Clear", "0", "Delete",
            ]
            .iter()
            .enumerate()
            {
                key(
                    c,
                    f,
                    s,
                    22 + (i as i32 % 3) * 229,
                    710 + (i as i32 / 3) * 148,
                    213,
                    132,
                    PAPER,
                    INK,
                )
            }
        } else {
            center(c, f, "Scan or enter a product code", 360, 924, 37, INK);
            center(c, f, "Lookups use Open Food Facts", 360, 984, 30, GRAY);
            center(
                c,
                f,
                "Camera images stay on your phone",
                360,
                1030,
                28,
                GRAY,
            )
        }
        key(
            c,
            f,
            if self.camera { "Stop" } else { "Camera" },
            20,
            1360,
            324,
            105,
            INK,
            WHITE,
        );
        key(
            c,
            f,
            if self.pad { "Look up" } else { "Enter code" },
            359,
            1360,
            343,
            105,
            PAPER,
            INK,
        );
    }
}
fn main() -> std::io::Result<()> {
    run(Scanner::new())
}
#[test]
fn offline() {
    let mut s = Scanner::new();
    preview(&s, "sample");
    s.input(DOWN, 455, 1400);
    assert!(s.pad);
    for b in SAMPLE.bytes() {
        let i = if b == 48 { 10 } else { b - 49 } as i32;
        s.input(DOWN, 60 + i % 3 * 229, 760 + i / 3 * 148)
    }
    s.input(DOWN, 505, 1400);
    assert!(s.food.is_some());
    assert!(!s.pad);
    s.input(DOWN, 615, 772);
    assert!(!s.portion);
    s.input(DOWN, 232, 1181);
    preview(&s, "ingredients");
    assert_eq!(s.page, 1)
}
