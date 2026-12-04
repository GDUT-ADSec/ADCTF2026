use ret2api::audit;
use ret2api::utils;

const FIRST_HALF = "dN5-m@st3r-Kn0wS-DnS5ec-";
const TEMPLATE = "can-identify-them-through-traffic-and-steganography-is-interesting-huh";
const ENCRYPT_KEY = "H3llo4DCTf2o26";
const PREFIX = "flag";
const MAX_ID = 10000000;

pub async fn check(bucket, user, team, submission) {
  let flag = utils::Flag::parse(submission.content)?;
  if flag.prefix() != PREFIX {
    return Ok((false, `Wrong format! flag should be ${PREFIX}{...}`, None));
  }

  let expected = `${FIRST_HALF}${audit::encode(TEMPLATE, ENCRYPT_KEY, user.id)}`;

  if flag.content() == expected {
    return Ok((true, "Correct!", None));
  }

  let content = flag.content();
  let encoded = content[24..];

  let dec_id = match audit::decode(TEMPLATE, ENCRYPT_KEY, encoded) {
    Ok(id) => id,
    Err(_) => return Ok((false, "Incorrect!", None)),
  };

  if dec_id <= 0 || dec_id > MAX_ID {
    return Ok((false, "Incorrect!", None));
  }

  if dec_id != user.id {
    return Ok((false, "Incorrect!", Some(#{
      peer_team: dec_id,
      reason: `user ${user.id}:'${user.account}' may cheated with user ${dec_id}`
    })));
  }

  Ok((false, "Incorrect!", None))
}

pub async fn environ(bucket, user, team) {
  let content = `${FIRST_HALF}${audit::encode(TEMPLATE, ENCRYPT_KEY, user.id)}`;
  Ok(#{
    FLAG: utils::Flag::new().with_prefix(PREFIX).with_content(content).to_string(),
  })
}
