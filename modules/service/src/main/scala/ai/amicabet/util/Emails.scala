package ai.amicabet.util

import amicabet.common.Email

object Emails:

  /** Emails are stored in lower case, so Ana@Example.com and ana@example.com are one bettor. */
  def normalize(email: Email): Email = Email(email.value.trim.toLowerCase)
