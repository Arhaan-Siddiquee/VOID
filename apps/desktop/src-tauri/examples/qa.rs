// Test-only CLI. Its DB and scan root are confined to a disposable test fixture.
use serde_json::{json, Value};
use void_desktop::*;
fn main() -> Result<()> {
    let mut args = std::env::args().skip(1);
    let temp = std::path::PathBuf::from(args.next().unwrap());
    let cmd = args.next().unwrap();
    let payload: Value = serde_json::from_str(&args.next().unwrap())?;
    let mut db = open(&temp.join("test.db"))?;
    let reply = match cmd.as_str() {
        "drive_test" => {
            assert_eq!(payload["root"], "D:\\");
            benchmark::measure(
                &temp,
                u64::MAX,
                payload["mode"].as_str().unwrap(),
                64,
                &Control::default(),
                |_, _, _| {},
            )?
        }
        "read" => query(&db, payload["q"].clone())?,
        "start" => {
            let o: Options = serde_json::from_value(payload["options"].clone())?;
            assert_eq!(std::path::Path::new(&o.root), temp.join("fixture"));
            json!(scan(&mut db, o, Value::Null, Control::default(), |_| {})?)
        }
        _ => panic!("Unexpected command"),
    };
    println!("{reply}");
    Ok(())
}
