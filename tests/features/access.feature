Feature: Who may reach the shop's records
  The OMS holds customer records, invoices and payment evidence. Until this was
  built, the API was open to anyone who knew the address and the staff PINs were
  compiled into the JavaScript, where they could be read from the bundle.

  Scenario: The API refuses a caller with no token
    When I ask the API for the customer list with no token
    Then the API should refuse me

  Scenario: The API refuses a made-up token
    When I ask the API for the customer list with a made-up token
    Then the API should refuse me

  Scenario: A signed-in member of staff is let through
    When I ask the API for the customer list as the Store Manager
    Then the API should answer

  Scenario: A wrong PIN is refused
    When I try to sign in with the wrong PIN
    Then I should not be signed in
    And the reason should not say which of the two was wrong

  # The customer's own link is deliberately open: it is emailed to them and they
  # have no account to sign in to.
  Scenario: A customer can still open their tracking link
    Given a customer opens the tracking link for an order that has not started
    Then the tracking page should offer three steps

  # These routes used to re-check the Owner by taking their phone and PIN in the
  # request body. Once the PINs left the bundle there was no PIN to send, and
  # every one of them refused — staff could not be added, edited or removed.
  Rule: Managing staff is authorised by the signed-in session

    Scenario: The Owner adds and removes a staff account
      When the Owner adds a staff account
      Then the account should be created
      And the Owner should be able to remove it again

    Scenario: A tailor keeps multiple departments when Owner and Admin edit the account
      When the Owner creates a tailor in two departments
      And the Admin changes that tailor's departments
      Then both updated tailor departments should remain saved

    Scenario: The Owner can find the permanent delete action
      Given I am signed in as the Owner
      And I open the User Management page
      When the Owner opens the actions for a non-owner staff account
      Then a permanent Delete action should be available

    Scenario: A Store Manager cannot add a staff account
      When the Store Manager tries to add a staff account
      Then the API should refuse me as not the Owner

    Scenario: Resetting a PIN ends the sessions the old one opened
      Given a member of staff is signed in
      When the Owner resets their PIN
      Then their old session should stop working
      And their old PIN should no longer sign them in

    Scenario: Deactivating a staff account survives a fresh page load
      Given a staff account whose status can be changed
      When the Owner deactivates that staff account
      Then a fresh staff list should show that account as inactive
      And that inactive staff account should not be able to sign in

  # The Add Staff form offered store names the database has never accepted, so
  # every save came back with a raw Postgres enum error. Nothing covered it.
  Rule: A staff account can actually be created

    Scenario: The Owner adds a member of staff to each place they can work
      When the Owner adds a member of staff to every store in turn
      Then each one should be created

    Scenario: An unknown store is refused in words a person can act on
      When the Owner adds a member of staff to "Head Office"
      Then the refusal should name the places staff can be assigned

    # The API accepted a new staff member all along. The form did not send one:
    # it carried a "Google Auth Code" box, marked required and checked by
    # nothing, so the browser refused to submit. Testing the endpoint said this
    # worked; the screen was the thing that did not.
    Scenario: The Owner adds a member of staff from the screen
      Given I am signed in as the Owner
      And I open the User Management page
      When the Owner fills in the Add Staff form
      Then the new member of staff should appear on the staff list

    Scenario: Full name and display name remain independent after editing
      Given a staff account with a separate full name and display name
      When the Owner edits both names independently
      Then a fresh staff list should retain both names independently

    Scenario: The Owner edits full name and display name independently on screen
      Given a staff account with a separate full name and display name
      And I am signed in as the Owner
      And I open the User Management page
      When the Owner edits both names from the staff profile
      Then the profile should show both edited names independently
      And a fresh staff list should retain both names independently

  Scenario: A deactivated member of staff who is using the app is signed out
    Given a member of staff is signed in
    And they have the app open
    When the Owner deactivates their account
    And they open another page in the app
    Then they should be back on the login page with a notice that the account was deactivated
    And their old session should be refused by the API
