Feature: Staff can allow push notifications on a device
  A device is subscribed by its owner, can be removed, and is refused if it is not a real subscription.

  Scenario: A device is subscribed, tested and removed
    Given push notifications are set up on the server
    When the Owner subscribes a device
    Then the server should hold that device
    When the Owner removes that device
    Then a test push for the Owner should be refused as there is no device

  Scenario: Something that is not a push subscription is refused
    Given push notifications are set up on the server
    Then subscribing with a plain http address should be refused
    And subscribing with an address that is not a push service should be refused
    And subscribing with no keys should be refused

  Scenario: A test push needs a subscribed device
    Given push notifications are set up on the server
    Then a test push for a member of staff with no device should be refused

  Scenario Outline: The notification settings can be hidden and stay hidden, for every role
    Given push notifications are set up on the server
    When the <role> opens their Notifications page
    Then the notification settings should be shown and open, as this device is not set up
    When they hide the notification settings
    Then nothing but the small toggle should be above the notifications
    And after a refresh the notification settings should still be hidden

    Examples:
      | role               |
      | Owner              |
      | Administrator      |
      | Accountant         |
      | Store Manager      |
      | Production Manager |
      | Inventory Manager  |
      | Tailor             |

  Scenario: Tapping a push notification opens the record it names
    Given the Owner has a notification that names an invoice
    When the Owner follows the link a push notification would open
    Then the Owner should have been taken to that invoice
    And the notification link should be cleared from the address
