import 'package:flutter/material.dart';
import '../core/api.dart';
class LibraryPage extends StatefulWidget {
  final Api api;
  const LibraryPage({super.key,required this.api});
  @override State<LibraryPage> createState()=>_LibraryPageState();
}
class _LibraryPageState extends State<LibraryPage> {
  final email=TextEditingController(), password=TextEditingController(), name=TextEditingController(), search=TextEditingController();
  Map<String,dynamic>? user;
  List<dynamic> items=[];
  String tab='Catalog';
  String? error;
  bool busy=false, registering=false;
  Api get api=>widget.api;
  @override void dispose(){email.dispose();password.dispose();name.dispose();search.dispose();super.dispose();}
  Future<void> run(Future<void> Function() action) async {
    if(busy)return;
    setState((){busy=true;error=null;});
    try{await action();}catch(e){if(mounted)setState(()=>error=e.toString());}finally{if(mounted)setState(()=>busy=false);}
  }
  Future<void> load(String page) async {
    final path=switch(page){'Catalog'=>'/books','History'=>'/loans/me','Requests'=>'/loans','Users'=>'/users',_=>'/dashboard'};
    final data=await api.call('GET',path);
    if(mounted)setState((){tab=page;items=data is List?data:[data];});
  }
  Future<void> login() async {
    if(registering) await api.call('POST','/auth/register',{'fullName':name.text,'email':email.text,'password':password.text});
    final data=await api.call('POST','/auth/login',{'email':email.text,'password':password.text});
    api.token=data['token'];
    final profile=await api.call('GET','/users/me');
    if(mounted)setState(()=>user=Map<String,dynamic>.from(profile));
    await load('Catalog');
  }
  bool get admin=>user?['role']=='admin';
  Future<void> find() async {
    final data=await api.call('GET','/external-books/search?q=${Uri.encodeQueryComponent(search.text)}');
    if(mounted)setState((){tab='External search';items=data;});
  }
  Future<void> editBook([Map? book]) async {
    final title=TextEditingController(text:book?['title']?.toString()),author=TextEditingController(text:book?['author']?.toString()),copies=TextEditingController(text:book?['copies']?.toString()??'1');
    final ok=await showDialog<bool>(context:context,builder:(c)=>AlertDialog(title:const Text('Book details'),content:Column(mainAxisSize:MainAxisSize.min,children:[TextField(controller:title,decoration:const InputDecoration(labelText:'Title')),TextField(controller:author,decoration:const InputDecoration(labelText:'Author')),TextField(controller:copies,keyboardType:TextInputType.number,decoration:const InputDecoration(labelText:'Copies'))]),actions:[TextButton(onPressed:()=>Navigator.pop(c,false),child:const Text('Cancel')),FilledButton(onPressed:()=>Navigator.pop(c,true),child:const Text('Save'))]));
    final body={'title':title.text,'author':author.text,'copies':int.tryParse(copies.text)??0};title.dispose();author.dispose();copies.dispose();
    if(ok==true)await run(()async{await api.call(book==null?'POST':'PATCH',book==null?'/books':'/books/${book['id']}',body);await load('Catalog');});
  }
  Widget tile(Map item){
    final cover=item['cover_url']??item['coverUrl'];
    final id=item['id'];
    return Card(child:Padding(padding:const EdgeInsets.all(12),child:Row(crossAxisAlignment:CrossAxisAlignment.start,children:[
      if(tab=='Catalog'||tab=='External search') SizedBox(width:64,height:96,child:cover==null?const Icon(Icons.menu_book,size:40):Image.network(cover.toString(),fit:BoxFit.cover,errorBuilder:(_,_,_)=>const Icon(Icons.menu_book))),
      const SizedBox(width:12),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text((item['title']??item['full_name']??'Overview').toString(),style:Theme.of(context).textTheme.titleMedium),Text((item['author']??item['status']??item['email']??item.toString()).toString()),
      if(tab=='Catalog'&&!admin) TextButton(onPressed:busy?null:()=>run(()async{await api.call('POST','/loans',{'bookId':id});await load('History');}),child:const Text('Request loan')),
      if(tab=='Catalog'&&admin)TextButton(onPressed:busy?null:()=>editBook(item),child:const Text('Edit')),
      if(tab=='External search'&&admin)TextButton(onPressed:busy?null:()=>run(()async{await api.call('POST','/books/import',{'key':item['key'],'copies':1});await load('Catalog');}),child:const Text('Import one copy')),
      if(tab=='Requests'&&item['status']=='pending')Wrap(children:[TextButton(onPressed:busy?null:()=>run(()async{await api.call('PATCH','/loans/$id/approve');await load('Requests');}),child:const Text('Approve')),TextButton(onPressed:busy?null:()=>run(()async{await api.call('PATCH','/loans/$id/reject');await load('Requests');}),child:const Text('Reject'))]),
      if(tab=='Requests'&&item['status']=='approved')TextButton(onPressed:busy?null:()=>run(()async{await api.call('POST','/loans/$id/return');await load('Requests');}),child:const Text('Register return')),
    ]))])));
  }
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Digital Library'),actions:[if(user!=null)IconButton(icon:const Icon(Icons.logout),onPressed:busy?null:()=>run(()async{await api.call('POST','/auth/logout');api.token=null;setState(()=>user=null);}))]),body:SafeArea(child:Center(child:ConstrainedBox(constraints:const BoxConstraints(maxWidth:850),child:Padding(padding:const EdgeInsets.all(16),child:Column(children:[
    if(busy)const LinearProgressIndicator(),if(error!=null)Text(error!,style:TextStyle(color:Theme.of(context).colorScheme.error)),
    if(user==null)...[const Spacer(),const Icon(Icons.auto_stories,size:80),Text('Your next chapter',style:Theme.of(context).textTheme.headlineMedium),if(registering)TextField(controller:name,decoration:const InputDecoration(labelText:'Full name')),TextField(controller:email,decoration:const InputDecoration(labelText:'Email')),TextField(controller:password,obscureText:true,decoration:const InputDecoration(labelText:'Password')),const SizedBox(height:16),FilledButton(onPressed:busy?null:()=>run(login),child:Text(registering?'Register':'Sign in')),TextButton(onPressed:busy?null:()=>setState(()=>registering=!registering),child:Text(registering?'Back to login':'Create student account')),const Spacer()]
    else...[Align(alignment:Alignment.centerLeft,child:Text('Welcome, ${user!['full_name']}',style:Theme.of(context).textTheme.headlineSmall)),Wrap(spacing:8,children:[for(final page in ['Catalog','History',if(admin)...['Requests','Users','Dashboard']]) ChoiceChip(label:Text(page),selected:tab==page,onSelected:busy?null:(_)=>run(()=>load(page))),if(admin)ActionChip(label:const Text('Add book'),onPressed:busy?null:()=>editBook())]),Row(children:[Expanded(child:TextField(controller:search,decoration:const InputDecoration(labelText:'Search Open Library'),onSubmitted:(_)=>run(find))),IconButton(onPressed:busy?null:()=>run(find),icon:const Icon(Icons.search))]),const SizedBox(height:12),Expanded(child:items.isEmpty?const Center(child:Text('No records found')):ListView.builder(itemCount:items.length,itemBuilder:(_,i)=>tile(items[i] as Map)))]
  ]))))));
}
