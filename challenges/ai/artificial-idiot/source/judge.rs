//! * dynamic-leet.rx
//! Dynamic flag check with template and steganographic data.

use ret2api::audit;
use ret2api::utils;

/// the flag encryption key
const ENCRYPT_KEY = "Art1fici@1Id10t";
/// the flag prefix, the game name for example, `flag` means the flag will be `flag{...}`
const PREFIX = "flag";
/// the flag template (readable recommended), used to generate the correct flag content
const TEMPLATE = "it-is-very-dangerous-for-artificial-idiot-to-have-improper-permissions-on-knowledge-base";

/// Check flag submitted by user.
///
/// * bucket: the challenge `ret2api::bucket::Bucket` object
/// * user: { id: number, account: string, institute_id: number }
/// * team: { id: Option<number>, name: Option<string>, institute_id: Option<number> }
/// * submission: { id: number, user_id: number, team_id: Option<number>, challenge_id: number, content: string }
///
/// Returns: Result<(bool, string, Option<{peer_team: i64, reason: string}>), any>
/// means (correct, msg, audit: { peer_team, reason }), when audit is not None, the team will be treated as cheated,
/// and the platform will publish a event to administrators.
///
/// The audit message will be validate again in the platform, so don't worry about false positives.
pub async fn check(bucket, user, team, submission) {
  let flag = utils::Flag::parse(submission.content)?;
  if flag.prefix() != PREFIX {
    return Ok((false, `Wrong format! flag should be ${PREFIX}{...}`, None))
  }

  // the flag is correct, full matched
  let correct_content = audit::encode(TEMPLATE, ENCRYPT_KEY, user.id);
  if correct_content == flag.content() {
    return Ok((true, "Correct!", None));
  }

  // extract peer_team id
  let res = audit::decode(TEMPLATE, ENCRYPT_KEY, flag.content());
  let dec_id = match res {
    Ok(id) => id,
    // error handling
    Err(_) => return Ok((false, "Incorrect!", None))
  };

  // the flag is wrong, let's see whether the team has cheated
  if dec_id != user.id {
    return Ok((false, "Incorrect!", Some(#{
      peer_team: dec_id,
      reason: `user ${user.id}:'${user.account}' may cheated with user ${dec_id}`
    })));
  }

  Ok((false, "Incorrect!", None))
}

/// Provides the environment variables when user starts the challenge container.
///
/// * bucket: the challenge `ret2api::bucket::Bucket` object
/// * user: { id: number, account: string, institute_id: number }
/// * team: { id: Option<number>, name: Option<string>, institute_id: Option<number> }
///
/// Returns: Result<#{ [key: string]: string }, any>
pub async fn environ(bucket, user, team) {
  let content = audit::encode(TEMPLATE, ENCRYPT_KEY, user.id);
  Ok(#{
    FLAG: utils::Flag::new().with_prefix(PREFIX).with_content(content).to_string(),
  })
}
