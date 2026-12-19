use serde_json::json;
use void_desktop::*;
fn main() -> Result<()> {
    let mut db = open(":memory:".as_ref())?;
    let root = std::env::args().nth(1).expect("absolute sample directory");
    let id = scan(
        &mut db,
        Options {
            root,
            duplicates: true,
            workers: 3,
            ..Default::default()
        },
        json!(null),
        Control::default(),
        |_| {},
    )?;
    let mut data = json!({});
    for mode in [
        "history",
        "map",
        "distribution",
        "folders",
        "forgotten",
        "groups",
        "potential",
        "files",
    ] {
        data[mode] = query(&db, json!({"mode":mode,"id":id}))?
    }
    data["children"] = query(
        &db,
        json!({"mode":"map","id":id,"parent":data["map"][0]["id"]}),
    )?;
    println!("{}", data);
    Ok(())
}
