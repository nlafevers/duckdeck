/**
 * What an account keeps. The player reads it before they create one, so raise `privacyVersion`
 * whenever it changes in a way that they should agree to again.
 */
export function AccountPrivacy() {
  return (
    <>
      <p>
        <strong>What it keeps:</strong>
      </p>
      <ul>
        <li>a random player number, and the month in which you last used the account</li>
        <li>
          the public half of your passkey, and a scrambled form of your recovery code. Neither one
          lets anybody sign in
        </li>
        <li>how well you said you know ducks, and the birds and badges in your field journal</li>
        <li>
          your answers, hunts, and surveys, with the time of each one, also those that are already
          on this device
        </li>
        <li>
          only if you join the leaderboard of the daily challenge: a made-up name that you pick from
          a list, and your points for each day
        </li>
        <li>
          only if you share a photo from iNaturalist: the number of the observation and the species,
          but not that it came from you
        </li>
        <li>only if you help name photos: what you said about each photo</li>
      </ul>
      <p>
        <strong>What it does not keep:</strong> your name, your email address, your age, your
        location, or the exact words you typed. DuckDeck never asks for the first three.
      </p>
      <p>
        <strong>What it is for:</strong> your own progress on all of your devices, and working out
        how hard each photo is, which birds get mixed up, and which bird a photo shows. DuckDeck
        also counts how many accounts are used each month, and may publish that number. Nobody sells
        your answers or shows them to others. Only totals over many players become part of the game.
      </p>
      <p>
        <strong>What others can see:</strong> nothing, unless you join the leaderboard. Then
        everyone who opens DuckDeck can see your made-up name, your place, and your points for the
        week and the month. When you leave it, your name and your points are deleted at once. The
        list of shared photos is public too, but it does not say who shared them.
      </p>
      <p>
        <strong>Where it is:</strong> at Cloudflare, the company that also stores the photos. Like
        every website, it can see your internet address. DuckDeck does not keep that. Once a month,
        a computer at GitHub, the company that hosts the app, works out the totals. It gets the
        answers without your player number, and keeps none of them.
      </p>
      <p>
        <strong>For how long:</strong> until you delete the account, which you can do at any time,
        or until nobody has used it for three years. Points for the leaderboard are deleted after
        about two months. Copies for emergencies are gone a week later.
      </p>
    </>
  );
}
