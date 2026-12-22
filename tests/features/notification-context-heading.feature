Feature: A notification's message is kept at the top of the page it opens
  Opening a notification, in the app or from a push on the phone, takes the user to the
  record it names. A one-line heading there repeats what the notification said, so on a
  page with many records they can tell which one they came for.

  Scenario Outline: The <role> opens a notification and sees what it said at the top of the page
    Given a notification that names an invoice is waiting for the <role>
    When the <role> opens that notification from their Notifications page
    Then the page they land on should show that notification's message as a heading
    And the heading should sit on one line

    Examples:
      | role               |
      | Owner              |
      | Administrator      |
      | Store Manager      |
      | Accountant         |
      | Production Manager |

  Scenario Outline: A tapped push notification shows the same heading for the <role>
    Given a notification that names an invoice is waiting for the <role>
    When the <role> follows the link a push notification would open for it
    Then the page they land on should show that notification's message as a heading

    Examples:
      | role          |
      | Owner         |
      | Store Manager |
      | Accountant    |

  Scenario: The heading stays through a refresh, can be dismissed and does not follow the user elsewhere
    Given a notification that names an invoice is waiting for the Owner
    When the Owner opens that notification from their Notifications page
    Then the page they land on should show that notification's message as a heading
    When the page is refreshed
    Then the page they land on should show that notification's message as a heading
    When they dismiss the heading
    Then there should be no notification heading
    When the Owner opens that notification from their Notifications page
    And they go to their Overview from the menu
    Then there should be no notification heading
