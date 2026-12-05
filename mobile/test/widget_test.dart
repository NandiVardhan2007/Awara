import 'package:flutter_test/flutter_test.dart';
import 'package:interiors_owner/main.dart';

void main() {
  testWidgets('OwnerApp renders Atelier shell', (WidgetTester tester) async {
    await tester.pumpWidget(const OwnerApp());
    expect(find.text('Atelier'), findsAtLeastNWidgets(1));
  });
}
