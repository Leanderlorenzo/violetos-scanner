use std::sync::{
    atomic::{AtomicBool, Ordering},
    mpsc::SyncSender,
    Arc,
};
use std::{thread, time::Duration};
pub const SAMPLE: &str = "0099482490133";
pub struct Product {
    pub name: String,
    pub brand: String,
    pub serving: f64,
    pub nutrients: [Option<f64>; 6],
    pub ingredients: String,
    pub additives: String,
}
impl Product {
    pub fn demo() -> Self {
        Self{name:"Berry Crisp Pillows".into(),brand:"365 by Whole Foods Market".into(),serving:32.0,nutrients:[120.0,9.0,2.0,27.0,0.5,0.0].map(|x|Some(x/0.32)),ingredients:include_str!("sample.txt").trim().into(),additives:"Citric acid, natural flavors and rosemary extract. Contains milk ingredients. May contain tree nuts.".into()}
    }
    fn parse(body: &[u8]) -> Result<Self, &'static str> {
        let json: serde_json::Value =
            serde_json::from_slice(body).map_err(|_| "Could not read the response")?;
        let p = &json["product"];
        if !p.is_object() {
            return Err("No listing for this barcode");
        }
        let field = |k: &str| {
            p[k].as_str()
                .filter(|s| !s.is_empty())
                .unwrap_or("Not listed")
                .to_string()
        };
        let list = p["additives_tags"]
            .as_array()
            .map(|t| {
                t.iter()
                    .filter_map(|s| s.as_str())
                    .map(|s| s.trim_start_matches("en:").to_uppercase())
                    .collect::<Vec<_>>()
                    .join(", ")
            })
            .filter(|s| !s.is_empty())
            .unwrap_or("No additive information listed.".into());
        Ok(Self {
            name: field("product_name"),
            brand: field("brands"),
            serving: p["serving_quantity"]
                .as_f64()
                .filter(|x| *x > 0.0)
                .unwrap_or(100.0),
            nutrients: [
                "energy-kcal",
                "sugars",
                "proteins",
                "carbohydrates",
                "fat",
                "saturated-fat",
            ]
            .map(|k| p["nutriments"][format!("{k}_100g")].as_f64()),
            ingredients: field("ingredients_text"),
            additives: list,
        })
    }
}
pub enum Message {
    Image(Vec<u8>),
    Code(String),
    Product(Product),
    Error(&'static str),
}
pub type Stop = Arc<AtomicBool>;
fn allow(cap: &str, stop: &Stop) -> bool {
    for _ in 0..180 {
        if stop.load(Ordering::Relaxed) {
            return false;
        }
        match violet::sys(&format!("consent {cap}")).trim() {
            "allow" => return true,
            "pending" => thread::sleep(Duration::from_millis(220)),
            _ => return false,
        }
    }
    false
}
pub fn search(code: String, stop: Stop) -> Result<Product, &'static str> {
    if !allow("net", &stop) {
        return Err("Allow network access to look up food");
    }
    let url=format!("https://world.openfoodfacts.org/api/v2/product/{code}.json?fields=product_name,brands,serving_quantity,nutriments,ingredients_text,additives_tags");
    let response = violet::http::get(
        &url,
        &[(
            "User-Agent",
            "VioletOS-Scanner/1.0 (github.com/Leanderlorenzo/violetos-scanner)",
        )],
    )
    .map_err(|_| "Offline. Try again or use the sample")?;
    match response.status {
        200 => Product::parse(&response.body),
        404 => Err("No listing for this barcode"),
        _ => Err("Lookup failed. Please try again."),
    }
}
pub fn capture(tx: &SyncSender<Message>, stop: Stop) -> Result<(), &'static str> {
    if !allow("camera", &stop) {
        return Err("Camera permission needed");
    }
    let mut cam =
        violet::camera::Camera::open().map_err(|_| "Camera unavailable. Enter the code")?;
    let mut previous = None;
    while !stop.load(Ordering::Relaxed) {
        let raw = cam.next().map_err(|_| "Camera stopped. Try again")?;
        let (w, h, px) = violet::camera::grey(&raw);
        if w == 0 || h == 0 {
            continue;
        }
        let result = crate::ean::scan(w, h, &px);
        if result == previous {
            if let Some(code) = result {
                let _ = tx.send(Message::Code(code));
                break;
            }
        }
        previous = result;
        let mut image = Vec::with_capacity(340 * 160);
        let rotate = h < w;
        let (iw, ih) = if rotate { (h, w) } else { (w, h) };
        let dh = (iw * 160 / 340).min(ih);
        for j in 0..160 {
            for i in 0..340 {
                let x = i * iw / 340;
                let y = (ih - dh) / 2 + j * dh / 160;
                image.push(
                    px[if rotate {
                        (h - 1 - x) * w + y
                    } else {
                        y * w + x
                    }],
                )
            }
        }
        if tx.send(Message::Image(image)).is_err() {
            break;
        }
        thread::sleep(Duration::from_millis(45))
    }
    Ok(())
}
#[test]
fn parse_fields() {
    let p = Product::parse(
        br#"{"product":{"product_name":"Milk","nutriments":{"proteins_100g":3.3}}}"#,
    )
    .unwrap();
    assert_eq!(p.nutrients[2], Some(3.3));
    assert_eq!(p.nutrients[0], None);
    assert!(Product::parse(b"{}").is_err());
}
